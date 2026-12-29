import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

const BACKUPS_DIR = path.join(process.cwd(), 'backups');
const SQLITE_HEADER = 'SQLite format 3\0';

function ensureBackupsDir() {
  if (!fs.existsSync(BACKUPS_DIR)) {
    fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  }
}

function resolveDatabasePath(): string {
  const raw = (process.env.DATABASE_URL || 'file:./dev.db').trim();
  const stripped = raw.replace(/^file:/i, '').split('?')[0];
  if (path.isAbsolute(stripped)) {
    return stripped;
  }
  const inPrisma = path.resolve(process.cwd(), 'prisma', stripped);
  if (fs.existsSync(inPrisma)) {
    return inPrisma;
  }
  const inRoot = path.resolve(process.cwd(), stripped);
  if (fs.existsSync(inRoot)) {
    return inRoot;
  }
  return inPrisma;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatTimestampSlug(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

function sanitizeBackupFilename(name: string): string | null {
  const base = path.basename(name || '').trim();
  if (!base || !base.endsWith('.db') || /[^a-zA-Z0-9._-]/.test(base)) {
    return null;
  }
  return base;
}

function isValidSqliteBuffer(buf: Buffer): boolean {
  if (buf.length < 16) return false;
  return buf.subarray(0, 16).toString('utf8') === SQLITE_HEADER;
}

function listDiskBackups() {
  ensureBackupsDir();
  const entries = fs
    .readdirSync(BACKUPS_DIR)
    .filter((f) => f.endsWith('.db'))
    .map((filename) => {
      const fullPath = path.join(BACKUPS_DIR, filename);
      const stat = fs.statSync(fullPath);
      const isPreRestore = filename.startsWith('pre_restore_');
      const createdAt = stat.mtime.toISOString();
      const date = stat.mtime.toLocaleString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
      return {
        id: filename,
        filename,
        name: isPreRestore ? `Pre-Restore Safety Snapshot` : `SQLite Database Backup`,
        type: isPreRestore ? 'Pre-Restore' : 'SQLite (.db)',
        date,
        createdAt,
        bytes: stat.size,
        size: formatBytes(stat.size),
        status: 'Verified',
        location: '/backups',
        mtimeMs: stat.mtimeMs,
      };
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs);

  return entries;
}

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (
    !user ||
    (!hasPermission(user, 'manage_settings') &&
      user.role !== 'SUPER_ADMIN' &&
      user.role !== 'ADMIN')
  ) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  ensureBackupsDir();

  // Direct binary download of a real .db backup file
  const downloadParam = req.nextUrl.searchParams.get('download');
  if (downloadParam) {
    const safeName = sanitizeBackupFilename(downloadParam);
    if (!safeName) {
      return NextResponse.json({ error: 'Invalid backup filename' }, { status: 400 });
    }
    const fullPath = path.join(BACKUPS_DIR, safeName);
    if (!fs.existsSync(fullPath)) {
      return NextResponse.json({ error: 'Backup file not found' }, { status: 404 });
    }
    const fileBuf = fs.readFileSync(fullPath);
    return new NextResponse(fileBuf, {
      status: 200,
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${safeName}"`,
        'Content-Length': String(fileBuf.length),
        'Cache-Control': 'no-store',
      },
    });
  }

  const records = listDiskBackups();
  const totalBytes = records.reduce((sum, r) => sum + r.bytes, 0);

  const dbPath = resolveDatabasePath();
  const liveDbBytes = fs.existsSync(dbPath) ? fs.statSync(dbPath).size : 0;

  return NextResponse.json({
    backups: records,
    overview: {
      totalBackups: records.length,
      latestBackup: records[0]?.date || 'No backups yet',
      backupSize: formatBytes(totalBytes),
      liveDbSize: formatBytes(liveDbBytes),
      totalBytes,
    },
  });
}

export async function POST() {
  const user = await getCurrentUser();
  if (!user || (!hasPermission(user, 'manage_settings') && user.role !== 'SUPER_ADMIN')) {
    return NextResponse.json({ error: 'Unauthorized: Admin privileges required' }, { status: 403 });
  }

  ensureBackupsDir();

  try {
    const dbPath = resolveDatabasePath();
    if (!fs.existsSync(dbPath)) {
      return NextResponse.json(
        { error: `SQLite database file not found at ${dbPath}` },
        { status: 500 }
      );
    }

    // Flush WAL journal so all committed writes are in the main .db file before copying
    try {
      await prisma.$executeRawUnsafe('PRAGMA wal_checkpoint(TRUNCATE);');
    } catch {
      // Ignore if DB is not in WAL mode
    }

    const now = new Date();
    const filename = `ridhali_backup_${formatTimestampSlug(now)}.db`;
    const destPath = path.join(BACKUPS_DIR, filename);

    fs.copyFileSync(dbPath, destPath);
    const stat = fs.statSync(destPath);

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'CREATE_BACKUP',
        entity: 'Backup',
        entityId: filename,
        details: `Created SQLite backup ${filename} (${formatBytes(stat.size)})`,
      },
    });

    return NextResponse.json({
      success: true,
      backup: {
        id: filename,
        filename,
        name: 'SQLite Database Backup',
        type: 'SQLite (.db)',
        bytes: stat.size,
        size: formatBytes(stat.size),
        createdAt: stat.mtime.toISOString(),
        status: 'Verified',
      },
    });
  } catch (err: any) {
    console.error('Create SQLite backup error:', err);
    return NextResponse.json({ error: err.message || 'Failed to create backup' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || (!hasPermission(user, 'manage_settings') && user.role !== 'SUPER_ADMIN')) {
    return NextResponse.json({ error: 'Unauthorized: Admin privileges required' }, { status: 403 });
  }

  ensureBackupsDir();

  try {
    const dbPath = resolveDatabasePath();
    if (!fs.existsSync(dbPath)) {
      return NextResponse.json({ error: 'Active SQLite database not found' }, { status: 500 });
    }

    let restoreBuffer: Buffer;
    let sourceLabel = '';

    const contentType = req.headers.get('content-type') || '';
    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const file = formData.get('file');
      if (!file || !(file instanceof Blob)) {
        return NextResponse.json({ error: 'Please upload a .db backup file' }, { status: 400 });
      }
      restoreBuffer = Buffer.from(await file.arrayBuffer());
      sourceLabel = (file as File).name || 'uploaded.db';
    } else {
      const body = await req.json().catch(() => ({}));
      const safeName = sanitizeBackupFilename(body.filename || body.id);
      if (!safeName) {
        return NextResponse.json({ error: 'Valid backup filename is required' }, { status: 400 });
      }
      const sourcePath = path.join(BACKUPS_DIR, safeName);
      if (!fs.existsSync(sourcePath)) {
        return NextResponse.json({ error: 'Backup file not found on disk' }, { status: 404 });
      }
      restoreBuffer = fs.readFileSync(sourcePath);
      sourceLabel = safeName;
    }

    if (!isValidSqliteBuffer(restoreBuffer)) {
      return NextResponse.json(
        { error: 'Invalid file: not a valid SQLite 3 database (.db) file.' },
        { status: 400 }
      );
    }

    // Step 1: Flush WAL and create a real pre-restore safety backup of the current live DB
    try {
      await prisma.$executeRawUnsafe('PRAGMA wal_checkpoint(TRUNCATE);');
    } catch {
      // Ignore if not WAL
    }

    const preRestoreFilename = `pre_restore_${formatTimestampSlug(new Date())}.db`;
    const preRestorePath = path.join(BACKUPS_DIR, preRestoreFilename);
    fs.copyFileSync(dbPath, preRestorePath);

    // Step 2: Disconnect Prisma, replace live DB file, clean WAL/SHM sidecars, reconnect
    await prisma.$disconnect();
    try {
      fs.writeFileSync(dbPath, restoreBuffer);
      for (const suffix of ['-wal', '-shm']) {
        const sidecar = `${dbPath}${suffix}`;
        if (fs.existsSync(sidecar)) {
          try {
            fs.unlinkSync(sidecar);
          } catch {
            // ignore locked sidecar
          }
        }
      }
    } finally {
      await prisma.$connect();
    }

    // Log restore in AuditLog (best-effort in case restored DB has different user IDs)
    try {
      await prisma.auditLog.create({
        data: {
          userId: user.id,
          action: 'RESTORE_BACKUP',
          entity: 'Backup',
          entityId: sourceLabel,
          details: `Restored SQLite database from ${sourceLabel} (pre-restore backup saved as ${preRestoreFilename})`,
        },
      });
    } catch {
      // ignore if user ID doesn't exist in restored snapshot
    }

    return NextResponse.json({
      success: true,
      preRestoreBackup: preRestoreFilename,
      message: `Database restored from ${sourceLabel}. Safety backup saved as ${preRestoreFilename}.`,
    });
  } catch (err: any) {
    console.error('Restore SQLite backup error:', err);
    return NextResponse.json({ error: err.message || 'Failed to restore backup' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || (!hasPermission(user, 'manage_settings') && user.role !== 'SUPER_ADMIN')) {
    return NextResponse.json({ error: 'Unauthorized: Admin privileges required' }, { status: 403 });
  }

  ensureBackupsDir();

  const { searchParams } = new URL(req.url);
  const rawName = searchParams.get('filename') || searchParams.get('id') || '';
  const safeName = sanitizeBackupFilename(rawName);
  if (!safeName) {
    return NextResponse.json({ error: 'Valid backup filename is required' }, { status: 400 });
  }

  const fullPath = path.join(BACKUPS_DIR, safeName);
  if (!fs.existsSync(fullPath)) {
    return NextResponse.json({ error: 'Backup file not found' }, { status: 404 });
  }

  fs.unlinkSync(fullPath);

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: 'DELETE_BACKUP',
      entity: 'Backup',
      entityId: safeName,
      details: `Deleted SQLite backup file ${safeName}`,
    },
  });

  return NextResponse.json({ success: true });
}
