import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';
import { ensureDefaultLegalPages } from '@/lib/ensure-default-pages';

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 90);
}

export async function GET(req: NextRequest) {
  // Ensure basic CMS legal pages (Terms & Conditions, Privacy Policy) exist in DB
  await ensureDefaultLegalPages();

  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status');
  const statusEn = searchParams.get('statusEn');
  const statusDv = searchParams.get('statusDv');
  const translationStatus = searchParams.get('translationStatus');
  const translatorId = searchParams.get('translatorId');
  const assignedEditorId = searchParams.get('assignedEditorId');
  const assignedToMe = searchParams.get('assignedToMe') === 'true';
  const type = searchParams.get('type'); // PAGE, ARTICLE, ALL
  const categorySlug = searchParams.get('category');
  const parentId = searchParams.get('parentId');
  const search = searchParams.get('q');
  const sort = searchParams.get('sort') || 'updated_desc'; // updated_desc, updated_asc, title_asc, views_desc
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
  const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get('pageSize') || '50', 10)));
  const includeAll = searchParams.get('all') === 'true';

  const user = await getCurrentUser();

  const where: Record<string, unknown> = {};

  if (!includeAll || !user) {
    where.status = 'PUBLISHED';
  } else {
    // Check view permissions if requesting internal CMS view
    if (type === 'PAGE' && !hasPermission(user, 'view_pages') && !hasPermission(user, 'view_posts')) {
      return NextResponse.json({ error: 'Permission denied: view_pages required' }, { status: 403 });
    }
    if (status && status !== 'ALL') {
      where.status = status;
    }
    if (statusEn && statusEn !== 'ALL') {
      where.statusEn = statusEn;
    }
    if (statusDv && statusDv !== 'ALL') {
      where.statusDv = statusDv;
    }
    if (translationStatus && translationStatus !== 'ALL') {
      where.translationStatus = translationStatus;
    }
    if (translatorId && translatorId !== 'ALL') {
      where.translatorId = translatorId;
    }
    if (assignedEditorId && assignedEditorId !== 'ALL') {
      where.assignedEditorId = assignedEditorId;
    }
    if (assignedToMe && user) {
      where.OR = [{ assignedEditorId: user.id }, { authorId: user.id }, { translatorId: user.id }];
    }
  }

  if (type && type !== 'ALL') {
    where.type = type;
  }

  if (parentId === 'ROOT') {
    where.parentId = null;
  } else if (parentId) {
    where.parentId = parentId;
  }

  if (categorySlug && categorySlug !== 'ALL') {
    where.category = { slug: categorySlug };
  }

  if (search && search.trim()) {
    const q = search.trim();
    where.OR = [
      { titleEn: { contains: q } },
      { titleDv: { contains: q } },
      { slug: { contains: q } },
      { excerptEn: { contains: q } },
      { excerptDv: { contains: q } },
      { contentEn: { contains: q } },
      { contentDv: { contains: q } },
    ];
  }

  const orderBy =
    sort === 'updated_asc'
      ? [{ updatedAt: 'asc' as const }]
      : sort === 'title_asc'
      ? [{ titleEn: 'asc' as const }]
      : sort === 'views_desc'
      ? [{ views: 'desc' as const }]
      : [{ featured: 'desc' as const }, { updatedAt: 'desc' as const }];

  const [total, posts] = await Promise.all([
    prisma.post.count({ where }),
    prisma.post.findMany({
      where,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        author: {
          select: { id: true, name: true, nameDv: true, role: true },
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
        _count: {
          select: { revisions: true, comments: true, children: true },
        },
      },
    }),
  ]);

  return NextResponse.json({
    posts,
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
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  try {
    const body = await req.json();

    // Handle Page / Post Duplication
    if (body.duplicateFromId) {
      const source = await prisma.post.findUnique({ where: { id: body.duplicateFromId } });
      if (!source) {
        return NextResponse.json({ error: 'Source content not found' }, { status: 404 });
      }
      const isPage = source.type === 'PAGE';
      if (isPage && !hasPermission(user, 'create_page') && !hasPermission(user, 'create_post')) {
        return NextResponse.json({ error: 'Permission denied: create_page required' }, { status: 403 });
      }

      const dupSlug = `${source.slug}-copy-${Math.floor(1000 + Math.random() * 9000)}`;
      const duplicated = await prisma.post.create({
        data: {
          slug: dupSlug,
          slugDv: source.slugDv ? `${source.slugDv}-copy` : null,
          type: source.type,
          status: 'DRAFT',
          statusEn: 'DRAFT',
          statusDv: 'DRAFT',
          featured: false,
          breaking: false,
          memberOnly: source.memberOnly,
          navVisibility: source.navVisibility,
          coverImage: source.coverImage,
          featuredMediaId: source.featuredMediaId,
          parentId: source.parentId,
          translationGroupId: source.translationGroupId,
          titleEn: `${source.titleEn} (Copy)`,
          subtitleEn: source.subtitleEn,
          excerptEn: source.excerptEn,
          contentEn: source.contentEn,
          metaTitleEn: source.metaTitleEn,
          metaDescEn: source.metaDescEn,
          ogImageEn: source.ogImageEn,
          titleDv: `${source.titleDv} (ކޮޕީ)`,
          subtitleDv: source.subtitleDv,
          excerptDv: source.excerptDv,
          contentDv: source.contentDv,
          metaTitleDv: source.metaTitleDv,
          metaDescDv: source.metaDescDv,
          ogImageDv: source.ogImageDv,
          useBuilder: source.useBuilder,
          builderBlocks: source.builderBlocks || '[]',
          builderBlocksDv: source.builderBlocksDv || '[]',
          authorId: user.id,
          categoryId: source.categoryId,
        },
      });

      await prisma.revision.create({
        data: {
          postId: duplicated.id,
          editorId: user.id,
          versionNumber: 1,
          titleEn: duplicated.titleEn,
          titleDv: duplicated.titleDv,
          excerptEn: duplicated.excerptEn,
          excerptDv: duplicated.excerptDv,
          contentEn: duplicated.contentEn,
          contentDv: duplicated.contentDv,
          builderBlocks: duplicated.builderBlocks || '[]',
          builderBlocksDv: duplicated.builderBlocksDv || '[]',
          status: duplicated.status,
          statusEn: duplicated.statusEn,
          statusDv: duplicated.statusDv,
          note: `Duplicated from "${source.titleEn}"`,
        },
      });

      await prisma.auditLog.create({
        data: {
          userId: user.id,
          action: `DUPLICATE_${duplicated.type}`,
          entity: 'Post',
          entityId: duplicated.id,
          details: `Duplicated ${duplicated.type} "${source.titleEn}" -> "${duplicated.titleEn}"`,
        },
      });

      return NextResponse.json({ post: duplicated });
    }

    const isPage = body.type === 'PAGE';
    if (isPage) {
      if (!hasPermission(user, 'create_page') && !hasPermission(user, 'create_post')) {
        return NextResponse.json({ error: 'Permission denied: create_page required' }, { status: 403 });
      }
    } else {
      if (!hasPermission(user, 'create_post')) {
        return NextResponse.json({ error: 'Permission denied: create_post required' }, { status: 403 });
      }
    }

    const canPublish = isPage
      ? hasPermission(user, 'publish_page') || hasPermission(user, 'publish_post')
      : hasPermission(user, 'publish_post');

    const titleDv = (body.titleDv || 'ސުރުޚީ ނެތް ޞަފްޙާއެއް').trim();
    const titleEn = (body.titleEn || titleDv || 'Untitled Story').trim();

    let requestedStatus = body.status || 'DRAFT';
    if (requestedStatus === 'PUBLISHED' && !canPublish) {
      requestedStatus = 'REVIEW';
    }

    let requestedStatusEn = body.statusEn || requestedStatus;
    let requestedStatusDv = body.statusDv || requestedStatus;
    if (!canPublish) {
      if (requestedStatusEn === 'PUBLISHED') requestedStatusEn = 'REVIEW';
      if (requestedStatusDv === 'PUBLISHED') requestedStatusDv = 'REVIEW';
    }

    const baseSlug = slugify(body.slug || body.titleEn) || `story-${Date.now()}`;
    let finalSlug = baseSlug;
    const existingSlug = await prisma.post.findUnique({ where: { slug: finalSlug } });
    if (existingSlug) {
      finalSlug = `${baseSlug}-${Math.floor(1000 + Math.random() * 9000)}`;
    }

    const builderBlocksStr =
      typeof body.builderBlocks === 'string'
        ? body.builderBlocks
        : JSON.stringify(body.builderBlocks || []);

    const builderBlocksDvStr =
      typeof body.builderBlocksDv === 'string'
        ? body.builderBlocksDv
        : JSON.stringify(body.builderBlocksDv || []);

    const post = await prisma.post.create({
      data: {
        slug: finalSlug,
        slugDv: body.slugDv ? body.slugDv.trim() : null,
        type: isPage ? 'PAGE' : 'ARTICLE',
        status: requestedStatus,
        statusEn: requestedStatusEn,
        statusDv: requestedStatusDv,
        featured: Boolean(body.featured),
        breaking: Boolean(body.breaking),
        memberOnly: Boolean(body.memberOnly),
        navVisibility: body.navVisibility !== undefined ? Boolean(body.navVisibility) : true,
        coverImage: body.coverImage || null,
        featuredMediaId: body.featuredMediaId || null,
        parentId: body.parentId || null,
        translationGroupId: body.translationGroupId || `tr-${Date.now()}`,
        translationStatus: body.translationStatus || (titleDv && body.contentDv ? 'LINKED' : 'MISSING_TRANSLATION'),
        translatorId: body.translatorId || null,
        assignedEditorId: body.assignedEditorId || null,
        editorialFeedback: body.editorialFeedback || null,
        titleEn,
        subtitleEn: body.subtitleEn || null,
        excerptEn: body.excerptEn || (body.contentEn ? body.contentEn.slice(0, 250) : null),
        contentEn: body.contentEn || body.excerptEn || body.contentDv || body.excerptDv || '',
        metaTitleEn: body.metaTitleEn || titleEn || null,
        metaDescEn: body.metaDescEn || body.excerptEn || (body.contentEn ? body.contentEn.slice(0, 180) : null),
        ogImageEn: body.ogImageEn || null,
        titleDv,
        subtitleDv: body.subtitleDv || null,
        excerptDv: body.excerptDv || (body.contentDv ? body.contentDv.slice(0, 250) : null),
        contentDv: body.contentDv || body.excerptDv || body.contentEn || '',
        metaTitleDv: body.metaTitleDv || titleDv || null,
        metaDescDv: body.metaDescDv || body.excerptDv || (body.contentDv ? body.contentDv.slice(0, 180) : null),
        ogImageDv: body.ogImageDv || null,
        useBuilder: Boolean(body.useBuilder),
        builderBlocks: builderBlocksStr,
        builderBlocksDv: builderBlocksDvStr,
        publishedAt: requestedStatus === 'PUBLISHED' || requestedStatusEn === 'PUBLISHED' ? new Date() : null,
        publishedAtDv: requestedStatusDv === 'PUBLISHED' ? new Date() : null,
        authorId: user.id,
        categoryId: body.categoryId || null,
      },
    });

    await prisma.revision.create({
      data: {
        postId: post.id,
        editorId: user.id,
        versionNumber: 1,
        targetLanguage: body.targetLanguage || 'both',
        titleEn: post.titleEn,
        titleDv: post.titleDv,
        excerptEn: post.excerptEn,
        excerptDv: post.excerptDv,
        contentEn: post.contentEn,
        contentDv: post.contentDv,
        builderBlocks: post.builderBlocks,
        builderBlocksDv: post.builderBlocksDv,
        status: post.status,
        statusEn: post.statusEn,
        statusDv: post.statusDv,
        note: body.revisionNote || 'Initial bilingual version created',
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: `CREATE_${post.type}`,
        entity: 'Post',
        entityId: post.id,
        details: `Created ${post.type} "${post.titleEn}" (${post.status})`,
      },
    });

    return NextResponse.json({ post });
  } catch (err) {
    console.error('Create post/page error:', err);
    return NextResponse.json({ error: 'Failed to create content' }, { status: 500 });
  }
}
