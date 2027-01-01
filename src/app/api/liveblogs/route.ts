import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';
import { LiveblogRecord, LiveblogUpdateItem, parseLiveblogUpdates } from '@/lib/liveblog-types';

export const dynamic = 'force-dynamic';

function formatLiveblog(post: any): LiveblogRecord {
  const updates = parseLiveblogUpdates(post.contentEn);
  const lang: 'en' | 'dv' = post.subtitleEn === 'dv' ? 'dv' : 'en';
  return {
    id: post.id,
    slug: post.slug,
    title: lang === 'dv' ? post.titleDv || post.titleEn : post.titleEn || post.titleDv,
    language: lang,
    summary: post.excerptEn || post.excerptDv || '',
    coverImage: post.coverImage || null,
    isLive: Boolean(post.featured),
    published: post.status === 'PUBLISHED',
    categoryId: post.categoryId || null,
    category: post.category || null,
    author: post.author || { id: '', name: 'Administrator', nameDv: null },
    updates,
    updatesCount: updates.length,
    views: post.views || 0,
    createdAt: post.createdAt?.toISOString ? post.createdAt.toISOString() : String(post.createdAt),
    updatedAt: post.updatedAt?.toISOString ? post.updatedAt.toISOString() : String(post.updatedAt),
    publishedAt: post.publishedAt
      ? post.publishedAt.toISOString
        ? post.publishedAt.toISOString()
        : String(post.publishedAt)
      : null,
  };
}

function canManageLiveblogs(user: any): boolean {
  if (!user) return false;
  return (
    user.role === 'SUPER_ADMIN' ||
    user.role === 'ADMIN' ||
    user.role === 'EDITOR' ||
    hasPermission(user, 'create_post') ||
    hasPermission(user, 'edit_own_post') ||
    hasPermission(user, 'edit_any_post')
  );
}

// GET /api/liveblogs
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const slug = searchParams.get('slug');
  const activeOnly = searchParams.get('activeOnly') === 'true';

  try {
    // 1. Fetch single Live Blog by slug (Public & Preview)
    if (slug) {
      const post = await prisma.post.findFirst({
        where: { slug, type: 'LIVEBLOG' },
        include: {
          author: { select: { id: true, name: true, nameDv: true } },
          category: { select: { id: true, slug: true, nameEn: true, nameDv: true } },
        },
      });

      if (!post) {
        return NextResponse.json({ error: 'Live blog not found' }, { status: 404 });
      }

      const user = await getCurrentUser();
      if (post.status !== 'PUBLISHED' && !canManageLiveblogs(user)) {
        return NextResponse.json({ error: 'Live blog is not published' }, { status: 404 });
      }

      // Increment views for published public views
      if (post.status === 'PUBLISHED') {
        await prisma.post
          .update({ where: { id: post.id }, data: { views: { increment: 1 } } })
          .catch(() => {});
      }

      // Fetch related articles strictly if this liveblog has a category with other published articles
      let relatedPosts: any[] = [];
      if (post.categoryId) {
        relatedPosts = await prisma.post.findMany({
          where: {
            type: 'ARTICLE',
            status: 'PUBLISHED',
            categoryId: post.categoryId,
            id: { not: post.id },
          },
          orderBy: { publishedAt: 'desc' },
          take: 3,
          select: {
            id: true,
            slug: true,
            titleEn: true,
            titleDv: true,
            coverImage: true,
            publishedAt: true,
            createdAt: true,
            category: { select: { slug: true, nameEn: true, nameDv: true } },
          },
        });
      }

      return NextResponse.json({
        liveblog: formatLiveblog(post),
        relatedPosts,
      });
    }

    // 2. Fetch active LIVE & PUBLISHED liveblogs for Homepage top banner
    if (activeOnly) {
      const active = await prisma.post.findMany({
        where: {
          type: 'LIVEBLOG',
          status: 'PUBLISHED',
          featured: true,
        },
        orderBy: { updatedAt: 'desc' },
        take: 5,
        include: {
          author: { select: { id: true, name: true, nameDv: true } },
          category: { select: { id: true, slug: true, nameEn: true, nameDv: true } },
        },
      });

      return NextResponse.json({
        liveblogs: active.map(formatLiveblog),
      });
    }

    // 3. List all Live Blogs (Admin list)
    const all = await prisma.post.findMany({
      where: { type: 'LIVEBLOG' },
      orderBy: { createdAt: 'desc' },
      include: {
        author: { select: { id: true, name: true, nameDv: true } },
        category: { select: { id: true, slug: true, nameEn: true, nameDv: true } },
      },
    });

    return NextResponse.json({
      liveblogs: all.map(formatLiveblog),
      total: all.length,
    });
  } catch (error) {
    console.error('GET /api/liveblogs error:', error);
    return NextResponse.json({ error: 'Failed to load liveblogs' }, { status: 500 });
  }
}

// POST /api/liveblogs — Create new Live Blog
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!canManageLiveblogs(user)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const title = String(body.title || '').trim();
    const language: 'en' | 'dv' = body.language === 'dv' ? 'dv' : 'en';
    const summary = String(body.summary || '').trim();
    const coverImage = body.coverImage ? String(body.coverImage).trim() : null;
    const categoryId = body.categoryId ? String(body.categoryId).trim() : null;
    const isLive = body.isLive !== false;
    const published = body.published !== false;

    if (!title) {
      return NextResponse.json({ error: 'Live blog title is required' }, { status: 400 });
    }

    const baseSlug =
      title
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-') || `live-${Date.now()}`;

    let slug = baseSlug;
    const exists = await prisma.post.findUnique({ where: { slug } });
    if (exists) {
      slug = `${baseSlug}-${Math.floor(1000 + Math.random() * 9000)}`;
    }

    const status = published ? 'PUBLISHED' : 'DRAFT';
    const now = new Date();

    const created = await prisma.post.create({
      data: {
        slug,
        type: 'LIVEBLOG',
        status,
        statusEn: status,
        statusDv: status,
        featured: isLive,
        titleEn: title,
        titleDv: title,
        subtitleEn: language, // store selected language cleanly
        excerptEn: summary || null,
        excerptDv: summary || null,
        contentEn: JSON.stringify([]),
        contentDv: JSON.stringify([]),
        builderBlocks: '[]',
        builderBlocksDv: '[]',
        coverImage,
        categoryId: categoryId || null,
        authorId: user!.id,
        publishedAt: published ? now : null,
        publishedAtDv: published ? now : null,
      },
      include: {
        author: { select: { id: true, name: true, nameDv: true } },
        category: { select: { id: true, slug: true, nameEn: true, nameDv: true } },
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: user!.id,
        action: 'CREATE_LIVEBLOG',
        entity: 'Liveblog',
        entityId: created.id,
        details: `Created liveblog "${title}" (isLive=${isLive}, status=${status})`,
      },
    });

    return NextResponse.json({ liveblog: formatLiveblog(created) }, { status: 201 });
  } catch (error) {
    console.error('POST /api/liveblogs error:', error);
    return NextResponse.json({ error: 'Failed to create liveblog' }, { status: 500 });
  }
}

// PUT /api/liveblogs — Update metadata, toggle Live/Paused, or add/edit/delete timeline updates
export async function PUT(req: NextRequest) {
  const user = await getCurrentUser();
  if (!canManageLiveblogs(user)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const id = String(body.id || '').trim();
    if (!id) {
      return NextResponse.json({ error: 'Live blog ID is required' }, { status: 400 });
    }

    const existing = await prisma.post.findFirst({
      where: { id, type: 'LIVEBLOG' },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Live blog not found' }, { status: 404 });
    }

    const action = body.action as string | undefined;
    let updates = parseLiveblogUpdates(existing.contentEn);
    const updateData: Record<string, any> = {};

    if (action === 'toggle_live') {
      updateData.featured = !existing.featured;
    } else if (action === 'add_update') {
      const content = String(body.content || '').trim();
      const imageUrl = body.imageUrl ? String(body.imageUrl).trim() : null;
      const authorName =
        String(body.authorName || '').trim() || user!.name || 'News Desk';
      const embeddedPost = body.embeddedPost || null;

      if (!content && !imageUrl && !embeddedPost) {
        return NextResponse.json(
          { error: 'Please enter update text, attach an image, or embed an article' },
          { status: 400 }
        );
      }

      const newUpdate: LiveblogUpdateItem = {
        id: `upd_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        timestamp: body.timestamp || new Date().toISOString(),
        authorName,
        content,
        imageUrl,
        embeddedPost,
      };
      updates = [newUpdate, ...updates];
      const serialized = JSON.stringify(updates);
      updateData.contentEn = serialized;
      updateData.contentDv = serialized;
    } else if (action === 'edit_update') {
      const updateId = String(body.updateId || '').trim();
      const idx = updates.findIndex((u) => u.id === updateId);
      if (idx === -1) {
        return NextResponse.json({ error: 'Update entry not found' }, { status: 404 });
      }
      updates[idx] = {
        ...updates[idx],
        content: body.content !== undefined ? String(body.content) : updates[idx].content,
        authorName:
          body.authorName !== undefined
            ? String(body.authorName).trim() || updates[idx].authorName
            : updates[idx].authorName,
        imageUrl: body.imageUrl !== undefined ? body.imageUrl || null : updates[idx].imageUrl,
        embeddedPost:
          body.embeddedPost !== undefined ? body.embeddedPost : updates[idx].embeddedPost,
      };
      const serialized = JSON.stringify(updates);
      updateData.contentEn = serialized;
      updateData.contentDv = serialized;
    } else if (action === 'delete_update') {
      const updateId = String(body.updateId || '').trim();
      updates = updates.filter((u) => u.id !== updateId);
      const serialized = JSON.stringify(updates);
      updateData.contentEn = serialized;
      updateData.contentDv = serialized;
    } else {
      // General liveblog settings update
      if (body.title !== undefined) {
        const cleanTitle = String(body.title).trim();
        if (!cleanTitle) {
          return NextResponse.json({ error: 'Title cannot be empty' }, { status: 400 });
        }
        updateData.titleEn = cleanTitle;
        updateData.titleDv = cleanTitle;
      }
      if (body.language === 'en' || body.language === 'dv') {
        updateData.subtitleEn = body.language;
      }
      if (body.summary !== undefined) {
        const cleanSummary = String(body.summary).trim();
        updateData.excerptEn = cleanSummary || null;
        updateData.excerptDv = cleanSummary || null;
      }
      if (body.coverImage !== undefined) {
        updateData.coverImage = body.coverImage ? String(body.coverImage).trim() : null;
      }
      if (body.categoryId !== undefined) {
        updateData.categoryId = body.categoryId ? String(body.categoryId).trim() : null;
      }
      if (body.isLive !== undefined) {
        updateData.featured = Boolean(body.isLive);
      }
      if (body.published !== undefined) {
        const nextStatus = body.published ? 'PUBLISHED' : 'DRAFT';
        updateData.status = nextStatus;
        updateData.statusEn = nextStatus;
        updateData.statusDv = nextStatus;
        if (body.published && !existing.publishedAt) {
          updateData.publishedAt = new Date();
          updateData.publishedAtDv = new Date();
        }
      }
    }

    const updated = await prisma.post.update({
      where: { id },
      data: updateData,
      include: {
        author: { select: { id: true, name: true, nameDv: true } },
        category: { select: { id: true, slug: true, nameEn: true, nameDv: true } },
      },
    });

    return NextResponse.json({ liveblog: formatLiveblog(updated) });
  } catch (error) {
    console.error('PUT /api/liveblogs error:', error);
    return NextResponse.json({ error: 'Failed to update liveblog' }, { status: 500 });
  }
}

// DELETE /api/liveblogs?id=...
export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!canManageLiveblogs(user)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Live blog ID is required' }, { status: 400 });
  }

  try {
    const existing = await prisma.post.findFirst({ where: { id, type: 'LIVEBLOG' } });
    if (!existing) {
      return NextResponse.json({ error: 'Live blog not found' }, { status: 404 });
    }

    await prisma.post.delete({ where: { id } });

    await prisma.auditLog.create({
      data: {
        userId: user!.id,
        action: 'DELETE_LIVEBLOG',
        entity: 'Liveblog',
        entityId: id,
        details: `Deleted liveblog "${existing.titleEn}"`,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/liveblogs error:', error);
    return NextResponse.json({ error: 'Failed to delete liveblog' }, { status: 500 });
  }
}
