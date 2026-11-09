import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';
import fs from 'fs';
import path from 'path';

export async function GET() {
  const fontsDir = path.join(process.cwd(), 'public', 'fonts');
  if (!fs.existsSync(fontsDir)) {
    fs.mkdirSync(fontsDir, { recursive: true });
  }
  const files = fs.readdirSync(fontsDir).filter((f) => /\.(ttf|otf|woff|woff2)$/i.test(f));
  const fonts = files.map((f) => ({
    filename: f,
    name: f.replace(/\.(ttf|otf|woff|woff2)$/i, ''),
    url: `/fonts/${f}`,
  }));
  return NextResponse.json({ fonts });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (
    !user ||
    (!hasPermission(user, 'manage_appearance') &&
      !hasPermission(user, 'manage_settings') &&
      user.role !== 'SUPER_ADMIN')
  ) {
    return NextResponse.json(
      { error: 'Permission denied: manage_appearance required' },
      { status: 403 }
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    if (!file) {
      return NextResponse.json({ error: 'No font file provided' }, { status: 400 });
    }

    const ext = path.extname(file.name).toLowerCase();
    if (!['.ttf', '.otf', '.woff', '.woff2'].includes(ext)) {
      return NextResponse.json(
        { error: 'Invalid font file format. Supported: .ttf, .otf, .woff, .woff2' },
        { status: 400 }
      );
    }

    const rawBase = path.basename(file.name, ext);
    const cleanBase = rawBase.replace(/[^a-zA-Z0-9_-]/g, '_');
    const cleanName = `${cleanBase}${ext}`;

    const fontsDir = path.join(process.cwd(), 'public', 'fonts');
    if (!fs.existsSync(fontsDir)) {
      fs.mkdirSync(fontsDir, { recursive: true });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const destPath = path.join(fontsDir, cleanName);
    fs.writeFileSync(destPath, buffer);

    return NextResponse.json({
      success: true,
      font: {
        filename: cleanName,
        name: cleanBase,
        url: `/fonts/${cleanName}`,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to upload font' },
      { status: 500 }
    );
  }
}

