import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';
import { readPrivateStoredFile } from '@/lib/storage';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const key = searchParams.get('key') || '';

  if (!key || key.includes('..')) {
    return NextResponse.json({ error: 'Invalid storage key' }, { status: 400 });
  }

  const mediaItem = await prisma.media.findFirst({
    where: { storageKey: key },
  });

  if (!mediaItem) {
    return NextResponse.json({ error: 'Media asset not found' }, { status: 404 });
  }

  // Enforce access policy for PRIVATE_MEMBER and RESTRICTED files
  if (mediaItem.visibility !== 'PUBLIC') {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Authentication required to access private media' },
        { status: 401 }
      );
    }

    if (
      mediaItem.visibility === 'RESTRICTED' &&
      !hasPermission(user, 'view_media') &&
      !hasPermission(user, 'manage_media')
    ) {
      return NextResponse.json(
        { error: 'Insufficient permission to access restricted media asset' },
        { status: 403 }
      );
    }
  }

  const fileBuffer = await readPrivateStoredFile(key);
  if (!fileBuffer) {
    return NextResponse.json({ error: 'Stored binary not found on disk' }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(fileBuffer), {
    status: 200,
    headers: {
      'Content-Type': mediaItem.mimeType || 'application/octet-stream',
      'Cache-Control': mediaItem.visibility === 'PUBLIC' ? 'public, max-age=31536000' : 'private, no-cache',
      'Content-Disposition': `inline; filename="${encodeURIComponent(mediaItem.filename)}"`,
    },
  });
}

