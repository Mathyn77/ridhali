import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

const BACKUPS_DIR = path.join(process.cwd(), 'backups');

function ensureBackupsDir() {
  if (!fs.existsSync(BACKUPS_DIR)) {
    fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  }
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
  if (!base || !base.endsWith('.json') || /[^a-zA-Z0-9._-]/.test(base)) {
    return null;
  }
  return base;
}

async function dumpAllTables() {
  const [
    users,
    categories,
    media,
    posts,
    revisions,
    navigationMenus,
    menuItems,
    reusableSections,
    bookmarks,
    comments,
    siteSettings,
    auditLogs,
  ] = await Promise.all([
    prisma.user.findMany(),
    prisma.category.findMany(),
    prisma.media.findMany(),
    prisma.post.findMany(),
    prisma.revision.findMany(),
    prisma.navigationMenu.findMany(),
    prisma.menuItem.findMany(),
    prisma.reusableSection.findMany(),
    prisma.bookmark.findMany(),
    prisma.comment.findMany(),
    prisma.siteSetting.findMany(),
    prisma.auditLog.findMany(),
  ]);

  return {
    format: 'ridhali-db-backup-v1',
    createdAt: new Date().toISOString(),
    tables: {
      users,
      categories,
      media,
      posts,
      revisions,
      navigationMenus,
      menuItems,
      reusableSections,
      bookmarks,
      comments,
      siteSettings,
      auditLogs,
    },
  };
}

function listDiskBackups() {
  ensureBackupsDir();
  return fs
    .readdirSync(BACKUPS_DIR)
    .filter((f) => f.endsWith('.json'))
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
        name: isPreRestore ? 'Pre-Restore Safety Snapshot' : 'Database Full Backup',
        type: isPreRestore ? 'Pre-Restore' : 'MySQL / MariaDB (.json)',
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
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="${safeName}"`,
        'Content-Length': String(fileBuf.length),
        'Cache-Control': 'no-store',
      },
    });
  }

  const records = listDiskBackups();
  const totalBytes = records.reduce((sum, r) => sum + r.bytes, 0);

  let liveDbSize = 'MariaDB';
  try {
    const sizeRows = await prisma.$queryRawUnsafe<Array<{ mb: number | string | null }>>(
      `SELECT ROUND(SUM(data_length + index_length) / 1024 / 1024, 2) AS mb FROM information_schema.TABLES WHERE table_schema = DATABASE();`
    );
    const mb = Number(sizeRows?.[0]?.mb);
    if (!Number.isNaN(mb)) {
      liveDbSize = mb < 1 ? `${Math.round(mb * 1024)} KB` : `${mb.toFixed(2)} MB`;
    }
  } catch {
    // Fallback label if information_schema is restricted
  }

  return NextResponse.json({
    backups: records,
    overview: {
      totalBackups: records.length,
      latestBackup: records[0]?.date || 'No backups yet',
      backupSize: formatBytes(totalBytes),
      liveDbSize,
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
    const dump = await dumpAllTables();
    const filename = `ridhali_backup_${formatTimestampSlug(new Date())}.json`;
    const destPath = path.join(BACKUPS_DIR, filename);
    const json = JSON.stringify(dump, null, 2);
    fs.writeFileSync(destPath, json, 'utf8');
    const stat = fs.statSync(destPath);

    try {
      await prisma.auditLog.create({
        data: {
          userId: user.id,
          action: 'CREATE_BACKUP',
          entity: 'Backup',
          entityId: filename,
          details: `Created database full backup ${filename} (${formatBytes(stat.size)})`,
        },
      });
    } catch {
      // non-fatal
    }

    return NextResponse.json({
      success: true,
      backup: {
        id: filename,
        filename,
        name: 'Database Full Backup',
        type: 'MySQL / MariaDB (.json)',
        bytes: stat.size,
        size: formatBytes(stat.size),
        createdAt: stat.mtime.toISOString(),
        status: 'Verified',
      },
    });
  } catch (err: any) {
    console.error('Create PostgreSQL backup error:', err);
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
    let rawJson = '';
    let sourceLabel = '';

    const contentType = req.headers.get('content-type') || '';
    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const file = formData.get('file');
      if (!file || !(file instanceof Blob)) {
        return NextResponse.json({ error: 'Please upload a .json backup file' }, { status: 400 });
      }
      rawJson = await file.text();
      sourceLabel = (file as File).name || 'uploaded.json';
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
      rawJson = fs.readFileSync(sourcePath, 'utf8');
      sourceLabel = safeName;
    }

    let parsed: any;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      return NextResponse.json({ error: 'Invalid JSON backup file' }, { status: 400 });
    }

    if (
      (parsed?.format !== 'ridhali-db-backup-v1' && parsed?.format !== 'ridhali-pg-backup-v1') ||
      !parsed?.tables
    ) {
      return NextResponse.json(
        { error: 'Invalid backup format. Please select a Ridhali (.json) backup file.' },
        { status: 400 }
      );
    }

    // Step 1: Automatic pre-restore safety snapshot
    const preDump = await dumpAllTables();
    const preRestoreFilename = `pre_restore_${formatTimestampSlug(new Date())}.json`;
    fs.writeFileSync(
      path.join(BACKUPS_DIR, preRestoreFilename),
      JSON.stringify(preDump, null, 2),
      'utf8'
    );

    const t = parsed.tables;

    // Step 2: Transactional restore in foreign-key-safe order
    await prisma.$transaction(async (tx) => {
      await tx.auditLog.deleteMany();
      await tx.comment.deleteMany();
      await tx.bookmark.deleteMany();
      await tx.menuItem.deleteMany();
      await tx.navigationMenu.deleteMany();
      await tx.revision.deleteMany();
      await tx.reusableSection.deleteMany();
      await tx.post.deleteMany();
      await tx.media.deleteMany();
      await tx.category.deleteMany();
      await tx.siteSetting.deleteMany();
      await tx.user.deleteMany();

      if (t.users?.length) await tx.user.createMany({ data: t.users });
      if (t.categories?.length) await tx.category.createMany({ data: t.categories });
      if (t.media?.length) await tx.media.createMany({ data: t.media });
      if (t.posts?.length) {
        // Insert posts without parentId first, then update parentId to satisfy self-FK
        const postsNoParent = t.posts.map((p: any) => ({ ...p, parentId: null }));
        await tx.post.createMany({ data: postsNoParent });
        for (const p of t.posts) {
          if (p.parentId) {
            await tx.post.update({ where: { id: p.id }, data: { parentId: p.parentId } });
          }
        }
      }
      if (t.revisions?.length) await tx.revision.createMany({ data: t.revisions });
      if (t.navigationMenus?.length) await tx.navigationMenu.createMany({ data: t.navigationMenus });
      if (t.menuItems?.length) {
        const itemsNoParent = t.menuItems.map((m: any) => ({ ...m, parentId: null }));
        await tx.menuItem.createMany({ data: itemsNoParent });
        for (const m of t.menuItems) {
          if (m.parentId) {
            await tx.menuItem.update({ where: { id: m.id }, data: { parentId: m.parentId } });
          }
        }
      }
      if (t.reusableSections?.length) await tx.reusableSection.createMany({ data: t.reusableSections });
      if (t.bookmarks?.length) await tx.bookmark.createMany({ data: t.bookmarks });
      if (t.comments?.length) await tx.comment.createMany({ data: t.comments });
      if (t.siteSettings?.length) await tx.siteSetting.createMany({ data: t.siteSettings });
      if (t.auditLogs?.length) await tx.auditLog.createMany({ data: t.auditLogs });
    });

    return NextResponse.json({
      success: true,
      preRestoreBackup: preRestoreFilename,
      message: `PostgreSQL database restored from ${sourceLabel}. Safety backup saved as ${preRestoreFilename}.`,
    });
  } catch (err: any) {
    console.error('Restore PostgreSQL backup error:', err);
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

  try {
    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'DELETE_BACKUP',
        entity: 'Backup',
        entityId: safeName,
        details: `Deleted backup file ${safeName}`,
      },
    });
  } catch {
    // non-fatal
  }

  return NextResponse.json({ success: true });
}
