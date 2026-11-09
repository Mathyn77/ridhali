import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';
import {
  validateMediaUpload,
  storePersistentMediaFile,
  deletePersistentMediaFile,
  MediaVisibility,
} from '@/lib/storage';

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  const canViewAll =
    user && (hasPermission(user, 'view_media') || hasPermission(user, 'manage_media'));

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get('q') || '').trim();
  const mimeFilter = searchParams.get('type') || 'ALL'; // ALL, IMAGE, DOCUMENT
  const visibilityFilter = searchParams.get('visibility') || 'ALL';
  const sort = searchParams.get('sort') || 'newest'; // newest, oldest, size_desc, name_asc
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
  const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get('pageSize') || '24', 10)));

  const where: Record<string, unknown> = {};

  if (!canViewAll) {
    where.visibility = 'PUBLIC';
  } else if (visibilityFilter !== 'ALL') {
    where.visibility = visibilityFilter;
  }

  if (mimeFilter === 'IMAGE') {
    where.mimeType = { startsWith: 'image/' };
  } else if (mimeFilter === 'DOCUMENT') {
    where.NOT = { mimeType: { startsWith: 'image/' } };
  }

  if (q) {
    where.OR = [
      { filename: { contains: q } },
      { titleEn: { contains: q } },
      { titleDv: { contains: q } },
      { altEn: { contains: q } },
      { altDv: { contains: q } },
      { captionEn: { contains: q } },
      { captionDv: { contains: q } },
      { descriptionEn: { contains: q } },
      { descriptionDv: { contains: q } },
    ];
  }

  const orderBy =
    sort === 'oldest'
      ? { createdAt: 'asc' as const }
      : sort === 'size_desc'
      ? { size: 'desc' as const }
      : sort === 'name_asc'
      ? { filename: 'asc' as const }
      : { createdAt: 'desc' as const };

  const [total, items] = await Promise.all([
    prisma.media.count({ where }),
    prisma.media.findMany({
      where,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        uploader: { select: { id: true, name: true, nameDv: true, email: true } },
        _count: { select: { featuredInPosts: true } },
      },
    }),
  ]);

  return NextResponse.json({
    media: items,
    pagination: {
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (
    !user ||
    (!hasPermission(user, 'upload_media') && !hasPermission(user, 'manage_media'))
  ) {
    return NextResponse.json(
      { error: 'Permission denied: upload_media required' },
      { status: 403 }
    );
  }

  try {
    const contentType = req.headers.get('content-type') || '';
    if (!contentType.includes('multipart/form-data')) {
      return NextResponse.json(
        { error: 'Media uploads must use multipart/form-data with actual file binary' },
        { status: 400 }
      );
    }

    const formData = await req.formData();
    const files = formData.getAll('files') as File[];
    const singleFile = formData.get('file') as File | null;
    const uploadQueue: File[] = files.length > 0 ? files : singleFile ? [singleFile] : [];

    if (uploadQueue.length === 0) {
      return NextResponse.json({ error: 'No files provided for upload' }, { status: 400 });
    }

    const visibilityRaw = (formData.get('visibility') as string) || 'PUBLIC';
    const visibility: MediaVisibility =
      visibilityRaw === 'PRIVATE_MEMBER' || visibilityRaw === 'RESTRICTED'
        ? visibilityRaw
        : 'PUBLIC';

    const titleEn = (formData.get('titleEn') as string) || '';
    const titleDv = (formData.get('titleDv') as string) || '';
    const altEn = (formData.get('altEn') as string) || '';
    const altDv = (formData.get('altDv') as string) || '';
    const captionEn = (formData.get('captionEn') as string) || '';
    const captionDv = (formData.get('captionDv') as string) || '';
    const descriptionEn = (formData.get('descriptionEn') as string) || '';
    const descriptionDv = (formData.get('descriptionDv') as string) || '';

    const createdItems = [];
    const errors = [];

    for (const file of uploadQueue) {
      const arrayBuf = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuf);

      const validation = validateMediaUpload(
        file.name,
        file.type || 'application/octet-stream',
        buffer.length,
        buffer
      );

      if (!validation.valid) {
        errors.push({ filename: file.name, error: validation.error });
        continue;
      }

      const stored = await storePersistentMediaFile(file.name, buffer, visibility, file.type);

      const baseTitle = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
      const created = await prisma.media.create({
        data: {
          filename: file.name,
          storageKey: stored.storageKey,
          url: stored.url,
          mimeType: file.type,
          size: buffer.length,
          width: validation.width || null,
          height: validation.height || null,
          titleEn: titleEn || baseTitle,
          titleDv: titleDv || baseTitle,
          altEn: altEn || baseTitle,
          altDv: altDv || baseTitle,
          captionEn: captionEn || null,
          captionDv: captionDv || null,
          descriptionEn: descriptionEn || null,
          descriptionDv: descriptionDv || null,
          visibility,
          variantsJson: JSON.stringify(stored.variants),
          uploadedBy: user.id,
        },
        include: {
          uploader: { select: { id: true, name: true, nameDv: true } },
        },
      });

      createdItems.push(created);

      await prisma.auditLog.create({
        data: {
          userId: user.id,
          action: 'MEDIA_UPLOAD',
          entity: 'Media',
          entityId: created.id,
          details: `Uploaded ${created.filename} (${created.size} bytes, ${created.visibility}) to ${created.storageKey}`,
        },
      });
    }

    if (createdItems.length === 0 && errors.length > 0) {
      return NextResponse.json(
        { error: errors[0].error || 'File validation failed', errors },
        { status: 400 }
      );
    }

    return NextResponse.json({
      media: createdItems[0],
      uploaded: createdItems,
      errors,
    });
  } catch (err) {
    console.error('Media upload error:', err);
    return NextResponse.json({ error: 'Failed to process file upload' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (
    !user ||
    (!hasPermission(user, 'edit_media') && !hasPermission(user, 'manage_media'))
  ) {
    return NextResponse.json(
      { error: 'Permission denied: edit_media required' },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const {
      id,
      titleEn,
      titleDv,
      altEn,
      altDv,
      captionEn,
      captionDv,
      descriptionEn,
      descriptionDv,
      visibility,
    } = body;

    if (!id) {
      return NextResponse.json({ error: 'Media ID is required' }, { status: 400 });
    }

    const existing = await prisma.media.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Media item not found' }, { status: 404 });
    }

    // Ownership check if user only has edit_media and not full manage_media
    if (existing.uploadedBy !== user.id && !hasPermission(user, 'manage_media')) {
      return NextResponse.json(
        { error: 'You can only edit metadata for files you uploaded' },
        { status: 403 }
      );
    }

    const updated = await prisma.media.update({
      where: { id },
      data: {
        titleEn: titleEn !== undefined ? titleEn : existing.titleEn,
        titleDv: titleDv !== undefined ? titleDv : existing.titleDv,
        altEn: altEn !== undefined ? altEn : existing.altEn,
        altDv: altDv !== undefined ? altDv : existing.altDv,
        captionEn: captionEn !== undefined ? captionEn : existing.captionEn,
        captionDv: captionDv !== undefined ? captionDv : existing.captionDv,
        descriptionEn: descriptionEn !== undefined ? descriptionEn : existing.descriptionEn,
        descriptionDv: descriptionDv !== undefined ? descriptionDv : existing.descriptionDv,
        visibility:
          visibility === 'PUBLIC' || visibility === 'PRIVATE_MEMBER' || visibility === 'RESTRICTED'
            ? visibility
            : existing.visibility,
      },
      include: {
        uploader: { select: { id: true, name: true, nameDv: true } },
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'MEDIA_METADATA_UPDATE',
        entity: 'Media',
        entityId: updated.id,
        details: `Updated metadata for ${updated.filename}`,
      },
    });

    return NextResponse.json({ media: updated });
  } catch (err) {
    console.error('Media metadata update error:', err);
    return NextResponse.json({ error: 'Failed to update media metadata' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (
    !user ||
    (!hasPermission(user, 'delete_media') && !hasPermission(user, 'manage_media'))
  ) {
    return NextResponse.json(
      { error: 'Permission denied: delete_media required' },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  const force = searchParams.get('force') === 'true';

  if (!id) {
    return NextResponse.json({ error: 'Media id required' }, { status: 400 });
  }

  const mediaItem = await prisma.media.findUnique({ where: { id } });
  if (!mediaItem) {
    return NextResponse.json({ error: 'Media item not found' }, { status: 404 });
  }

  // Check if referenced in any Posts/Pages (coverImage, featuredMediaId, content, or builderBlocks)
  const referencingPosts = await prisma.post.findMany({
    where: {
      OR: [
        { featuredMediaId: mediaItem.id },
        { coverImage: mediaItem.url },
        { ogImageEn: mediaItem.url },
        { ogImageDv: mediaItem.url },
        { contentEn: { contains: mediaItem.url } },
        { contentDv: { contains: mediaItem.url } },
        { builderBlocks: { contains: mediaItem.url } },
      ],
    },
    select: {
      id: true,
      titleEn: true,
      titleDv: true,
      slug: true,
      type: true,
    },
  });

  if (referencingPosts.length > 0 && !force) {
    return NextResponse.json(
      {
        warning: true,
        error: `This file is currently referenced by ${referencingPosts.length} page(s) or article(s). Confirm deletion to proceed.`,
        references: referencingPosts,
      },
      { status: 409 }
    );
  }

  await deletePersistentMediaFile(mediaItem.storageKey);
  await prisma.media.delete({ where: { id } });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: 'MEDIA_DELETE',
      entity: 'Media',
      entityId: id,
      details: `Deleted media ${mediaItem.filename} (force=${force})`,
    },
  });

  return NextResponse.json({ success: true });
}
