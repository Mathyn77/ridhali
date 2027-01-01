import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';
import { ensureDefaultLegalPages } from '@/lib/ensure-default-pages';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const isTermsRequest = ['terms', 'terms-conditions', 'terms-and-conditions'].includes(id.toLowerCase());
  const isPrivacyRequest = ['privacy', 'privacy-policy', 'privacy-and-policy'].includes(id.toLowerCase());

  if (isTermsRequest || isPrivacyRequest) {
    await ensureDefaultLegalPages();
  }

  const orConditions: any[] = [{ id }, { slug: id }, { slugDv: id }];
  if (isTermsRequest) {
    orConditions.push(
      { slug: 'terms' },
      { slug: 'terms-conditions' },
      { slug: 'terms-and-conditions' },
      { slugDv: 'terms' },
      { slugDv: 'terms-conditions' }
    );
  }
  if (isPrivacyRequest) {
    orConditions.push(
      { slug: 'privacy' },
      { slug: 'privacy-policy' },
      { slugDv: 'privacy' },
      { slugDv: 'privacy-policy' }
    );
  }

  let post = await prisma.post.findFirst({
    where: {
      OR: orConditions,
    },
    include: {
      author: {
        select: { id: true, name: true, nameDv: true, role: true, bio: true, bioDv: true, avatarUrl: true },
      },
      translator: {
        select: { id: true, name: true, nameDv: true, role: true },
      },
      assignedEditor: {
        select: { id: true, name: true, nameDv: true, role: true },
      },
      category: true,
      parent: {
        select: { id: true, titleEn: true, titleDv: true, slug: true },
      },
      children: {
        select: { id: true, titleEn: true, titleDv: true, slug: true, status: true },
      },
      featuredMedia: true,
      revisions: {
        orderBy: { versionNumber: 'desc' },
        include: {
          editor: { select: { id: true, name: true, nameDv: true } },
        },
      },
      comments: {
        where: { approved: true },
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { id: true, name: true, nameDv: true, role: true } },
        },
      },
    },
  });

  if (!post) {
    return NextResponse.json({ error: 'Content not found' }, { status: 404 });
  }

  // Security: Unauthenticated public requests cannot access draft, review or archived content
  const currentUser = await getCurrentUser();
  if (!currentUser && post.status !== 'PUBLISHED') {
    return NextResponse.json({ error: 'Content not found or not published' }, { status: 404 });
  }

  // Increment real view counter when a published article/page is opened
  const skipTrack = req.nextUrl.searchParams.get('noTrack') === '1';
  let currentViews = post.views || 0;
  if (post.status === 'PUBLISHED' && !skipTrack) {
    try {
      const updated = await prisma.post.update({
        where: { id: post.id },
        data: { views: { increment: 1 } },
        select: { views: true },
      });
      currentViews = updated.views;
    } catch {
      // Non-fatal if concurrent update
    }
  }

  // Fallback: If content is empty but excerpt or meta description is provided, populate content
  const resolvedPost = {
    ...post,
    views: currentViews,
    contentDv: post.contentDv?.trim() || post.excerptDv?.trim() || post.metaDescDv?.trim() || post.contentEn || '',
    contentEn: post.contentEn?.trim() || post.excerptEn?.trim() || post.metaDescEn?.trim() || post.contentDv || '',
    comments: (post.comments || []).map((c) => {
      let authorName = c.user?.name || (c.language === 'dv' ? 'ކިޔުންތެރިއެއް' : 'Reader');
      let text = c.content;
      try {
        if (c.content.startsWith('{') && c.content.includes('"authorName"')) {
          const parsed = JSON.parse(c.content);
          if (parsed.authorName) authorName = parsed.authorName;
          if (parsed.text !== undefined) text = parsed.text;
        }
      } catch {
        // use raw
      }
      return {
        ...c,
        authorName,
        content: text,
      };
    }),
  };

  return NextResponse.json({ post: resolvedPost });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const existing = await prisma.post.findUnique({
    where: { id },
    include: { _count: { select: { revisions: true } } },
  });

  if (!existing) {
    return NextResponse.json({ error: 'Content not found' }, { status: 404 });
  }

  const isPage = existing.type === 'PAGE';
  const canEdit = isPage
    ? hasPermission(user, 'edit_any_page') ||
      hasPermission(user, 'edit_any_post') ||
      (existing.authorId === user.id &&
        (hasPermission(user, 'edit_own_page') || hasPermission(user, 'edit_own_post')))
    : hasPermission(user, 'edit_any_post') ||
      (existing.authorId === user.id && hasPermission(user, 'edit_own_post'));

  if (!canEdit) {
    return NextResponse.json({ error: 'Insufficient permission to edit this content' }, { status: 403 });
  }

  const canPublish = isPage
    ? hasPermission(user, 'publish_page') || hasPermission(user, 'publish_post')
    : hasPermission(user, 'publish_post');

  try {
    const body = await req.json();

    // Handle revision rollback if requested
    if (body.restoreRevisionId) {
      const rev = await prisma.revision.findUnique({ where: { id: body.restoreRevisionId } });
      if (!rev || rev.postId !== existing.id) {
        return NextResponse.json({ error: 'Revision not found' }, { status: 404 });
      }
      const nextVersion = existing._count.revisions + 1;
      const restored = await prisma.post.update({
        where: { id: existing.id },
        data: {
          titleEn: rev.titleEn,
          titleDv: rev.titleDv,
          excerptEn: rev.excerptEn,
          excerptDv: rev.excerptDv,
          contentEn: rev.contentEn,
          contentDv: rev.contentDv,
          builderBlocks: rev.builderBlocks,
        },
      });
      await prisma.revision.create({
        data: {
          postId: existing.id,
          editorId: user.id,
          versionNumber: nextVersion,
          titleEn: restored.titleEn,
          titleDv: restored.titleDv,
          excerptEn: restored.excerptEn,
          excerptDv: restored.excerptDv,
          contentEn: restored.contentEn,
          contentDv: restored.contentDv,
          builderBlocks: restored.builderBlocks || '[]',
          builderBlocksDv: restored.builderBlocksDv || '[]',
          status: restored.status,
          statusEn: restored.statusEn,
          statusDv: restored.statusDv,
          note: `Restored from revision #${rev.versionNumber}`,
        },
      });
      return NextResponse.json({ post: restored });
    }

    let nextStatus = body.status ?? existing.status;
    if ((nextStatus === 'PUBLISHED' || nextStatus === 'ARCHIVED') && !canPublish) {
      nextStatus = 'REVIEW';
    }

    let nextStatusEn = body.statusEn ?? existing.statusEn;
    let nextStatusDv = body.statusDv ?? existing.statusDv;
    if (!canPublish) {
      if (nextStatusEn === 'PUBLISHED') nextStatusEn = 'REVIEW';
      if (nextStatusDv === 'PUBLISHED') nextStatusDv = 'REVIEW';
    }

    const builderBlocksStr =
      body.builderBlocks !== undefined
        ? typeof body.builderBlocks === 'string'
          ? body.builderBlocks
          : JSON.stringify(body.builderBlocks)
        : existing.builderBlocks;

    const builderBlocksDvStr =
      body.builderBlocksDv !== undefined
        ? typeof body.builderBlocksDv === 'string'
          ? body.builderBlocksDv
          : JSON.stringify(body.builderBlocksDv)
        : existing.builderBlocksDv;

    // Prevent circular parentId assignment
    const safeParentId =
      body.parentId !== undefined
        ? body.parentId === existing.id
          ? null
          : body.parentId || null
        : existing.parentId;

    const targetLanguage =
      body.targetLanguage ||
      (body.titleDv !== undefined || body.contentDv !== undefined || body.builderBlocksDv !== undefined
        ? body.titleEn !== undefined || body.contentEn !== undefined || body.builderBlocks !== undefined
          ? 'both'
          : 'dv'
        : 'en');

    const publishedAt =
      (nextStatus === 'PUBLISHED' || nextStatusEn === 'PUBLISHED') && !existing.publishedAt
        ? new Date()
        : existing.publishedAt;

    const publishedAtDv =
      nextStatusDv === 'PUBLISHED' && !existing.publishedAtDv
        ? new Date()
        : existing.publishedAtDv;

    const updated = await prisma.post.update({
      where: { id: existing.id },
      data: {
        slug: body.slug ? body.slug.trim() : existing.slug,
        slugDv: body.slugDv !== undefined ? (body.slugDv ? body.slugDv.trim() : null) : existing.slugDv,
        titleEn: body.titleEn ? body.titleEn : (existing.titleEn || body.titleDv || 'Untitled Story'),
        subtitleEn: body.subtitleEn !== undefined && body.subtitleEn !== '' ? body.subtitleEn : existing.subtitleEn,
        excerptEn: body.excerptEn !== undefined && body.excerptEn !== '' ? body.excerptEn : existing.excerptEn,
        contentEn: body.contentEn !== undefined && body.contentEn !== '' ? body.contentEn : existing.contentEn,
        metaTitleEn: body.metaTitleEn !== undefined && body.metaTitleEn !== '' ? body.metaTitleEn : (body.titleEn || existing.titleEn || existing.titleDv),
        metaDescEn: body.metaDescEn !== undefined && body.metaDescEn !== '' ? body.metaDescEn : (body.excerptEn || existing.metaDescEn),
        ogImageEn: body.ogImageEn !== undefined && body.ogImageEn !== '' ? body.ogImageEn : existing.ogImageEn,
        titleDv: body.titleDv !== undefined ? (body.titleDv || existing.titleDv) : existing.titleDv,
        subtitleDv: body.subtitleDv !== undefined ? body.subtitleDv : existing.subtitleDv,
        excerptDv: body.excerptDv !== undefined ? body.excerptDv : (existing.excerptDv || body.contentDv?.slice(0, 250) || existing.contentDv?.slice(0, 250) || null),
        contentDv: body.contentDv !== undefined && body.contentDv !== '' ? body.contentDv : (existing.contentDv || body.excerptDv || existing.excerptDv || ''),
        metaTitleDv: body.metaTitleDv !== undefined && body.metaTitleDv !== '' ? body.metaTitleDv : (body.titleDv || existing.titleDv),
        metaDescDv: body.metaDescDv !== undefined && body.metaDescDv !== '' ? body.metaDescDv : (body.excerptDv || existing.metaDescDv),
        ogImageDv: body.ogImageDv !== undefined ? body.ogImageDv : existing.ogImageDv,
        status: nextStatus,
        statusEn: nextStatusEn,
        statusDv: nextStatusDv,
        translationStatus: body.translationStatus ?? existing.translationStatus,
        translatorId: body.translatorId !== undefined ? body.translatorId || null : existing.translatorId,
        assignedEditorId:
          body.assignedEditorId !== undefined ? body.assignedEditorId || null : existing.assignedEditorId,
        editorialFeedback:
          body.editorialFeedback !== undefined ? body.editorialFeedback || null : existing.editorialFeedback,
        type: body.type ?? existing.type,
        featured: body.featured !== undefined ? Boolean(body.featured) : existing.featured,
        breaking: body.breaking !== undefined ? Boolean(body.breaking) : existing.breaking,
        memberOnly: body.memberOnly !== undefined ? Boolean(body.memberOnly) : existing.memberOnly,
        navVisibility:
          body.navVisibility !== undefined ? Boolean(body.navVisibility) : existing.navVisibility,
        coverImage: body.coverImage !== undefined ? body.coverImage : existing.coverImage,
        featuredMediaId:
          body.featuredMediaId !== undefined
            ? body.featuredMediaId || null
            : existing.featuredMediaId,
        parentId: safeParentId,
        categoryId: body.categoryId !== undefined ? body.categoryId || null : existing.categoryId,
        useBuilder: body.useBuilder !== undefined ? Boolean(body.useBuilder) : existing.useBuilder,
        builderBlocks: builderBlocksStr,
        builderBlocksDv: builderBlocksDvStr,
        publishedAt,
        publishedAtDv,
      },
    });

    const nextVersion = existing._count.revisions + 1;
    await prisma.revision.create({
      data: {
        postId: updated.id,
        editorId: user.id,
        versionNumber: nextVersion,
        targetLanguage,
        titleEn: updated.titleEn,
        titleDv: updated.titleDv,
        excerptEn: updated.excerptEn,
        excerptDv: updated.excerptDv,
        contentEn: updated.contentEn,
        contentDv: updated.contentDv,
        builderBlocks: updated.builderBlocks,
        builderBlocksDv: updated.builderBlocksDv,
        status: updated.status,
        statusEn: updated.statusEn,
        statusDv: updated.statusDv,
        note: body.revisionNote || `Updated (${updated.status}) - ${targetLanguage.toUpperCase()}`,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: `UPDATE_${updated.type}`,
        entity: 'Post',
        entityId: updated.id,
        details: `Updated "${updated.titleEn}" to revision #${nextVersion} (${updated.status})`,
      },
    });

    return NextResponse.json({ post: updated });
  } catch (err) {
    console.error('Update post/page error:', err);
    return NextResponse.json({ error: 'Failed to update content' }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const existing = await prisma.post.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: 'Content not found' }, { status: 404 });
  }

  const canDelete =
    existing.type === 'PAGE'
      ? hasPermission(user, 'delete_page') || hasPermission(user, 'delete_post')
      : hasPermission(user, 'delete_post');

  if (!canDelete) {
    return NextResponse.json({ error: 'Permission denied: delete permission required' }, { status: 403 });
  }

  await prisma.post.delete({ where: { id } });
  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: `DELETE_${existing.type}`,
      entity: 'Post',
      entityId: id,
      details: `Deleted ${existing.type} "${existing.titleEn}"`,
    },
  });

  return NextResponse.json({ success: true });
}
