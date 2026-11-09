import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

function parseCommentContent(content: string, fallbackName = 'Reader') {
  let authorName = fallbackName;
  let text = content;
  try {
    if (content.startsWith('{') && content.includes('"authorName"')) {
      const parsed = JSON.parse(content);
      if (parsed.authorName) authorName = parsed.authorName;
      if (parsed.text !== undefined) text = parsed.text;
    }
  } catch {
    // raw text
  }
  return { authorName, text };
}

// GET /api/comments: Fetch comments (by postId for public, or all for admin moderation)
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const postId = searchParams.get('postId');
  const all = searchParams.get('all') === 'true';

  try {
    if (postId) {
      const comments = await prisma.comment.findMany({
        where: {
          postId,
          approved: true,
        },
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: { id: true, name: true, nameDv: true, role: true },
          },
        },
      });

      const formatted = comments.map((c) => {
        const { authorName, text } = parseCommentContent(
          c.content,
          c.user?.name || (c.language === 'dv' ? 'ކިޔުންތެރިއެއް' : 'Reader')
        );
        return {
          id: c.id,
          postId: c.postId,
          authorName,
          content: text,
          language: c.language,
          approved: c.approved,
          createdAt: c.createdAt,
        };
      });

      return NextResponse.json({ comments: formatted });
    }

    // Admin view: fetch all comments with post title and details
    const comments = await prisma.comment.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        post: {
          select: { id: true, titleEn: true, titleDv: true, slug: true },
        },
        user: {
          select: { id: true, name: true, nameDv: true, role: true },
        },
      },
    });

    const formatted = comments.map((c) => {
      const { authorName, text } = parseCommentContent(
        c.content,
        c.user?.name || (c.language === 'dv' ? 'ކިޔުންތެރިއެއް' : 'Reader')
      );
      return {
        id: c.id,
        postId: c.postId,
        postTitleEn: c.post?.titleEn || 'Untitled',
        postTitleDv: c.post?.titleDv || '',
        postSlug: c.post?.slug || '',
        authorName,
        content: text,
        language: c.language,
        approved: c.approved,
        createdAt: c.createdAt,
      };
    });

    return NextResponse.json({ comments: formatted });
  } catch (err) {
    console.error('Error fetching comments:', err);
    return NextResponse.json({ error: 'Failed to fetch comments' }, { status: 500 });
  }
}

// POST /api/comments: Submit a comment (by guest with name, or logged in user)
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { postId, authorName, content, language } = body;

    if (!postId || !content || !content.trim()) {
      return NextResponse.json({ error: 'Post ID and comment content are required' }, { status: 400 });
    }

    const cleanAuthorName = (authorName || '').trim() || (language === 'dv' ? 'ކިޔުންތެރިއެއް' : 'Reader');
    const cleanContent = content.trim();

    // Determine user association (use logged-in user if available, or fall back to system user)
    const currentUser = await getCurrentUser();
    let assignedUserId = currentUser?.id;

    if (!assignedUserId) {
      const fallbackUser = await prisma.user.findFirst({
        orderBy: { createdAt: 'asc' },
      });
      if (fallbackUser) {
        assignedUserId = fallbackUser.id;
      }
    }

    if (!assignedUserId) {
      return NextResponse.json({ error: 'No user account found to associate comment' }, { status: 500 });
    }

    // Store structured JSON payload preserving commenter name
    const payloadContent = JSON.stringify({
      authorName: cleanAuthorName,
      text: cleanContent,
    });

    const comment = await prisma.comment.create({
      data: {
        postId,
        userId: assignedUserId,
        content: payloadContent,
        language: language || 'dv',
        approved: false, // Enters moderation queue; requires admin approval before public display
      },
      include: {
        user: { select: { id: true, name: true, nameDv: true, role: true } },
      },
    });

    return NextResponse.json({
      comment: {
        id: comment.id,
        postId: comment.postId,
        authorName: cleanAuthorName,
        content: cleanContent,
        language: comment.language,
        approved: comment.approved,
        createdAt: comment.createdAt,
      },
    });
  } catch (err) {
    console.error('Error submitting comment:', err);
    return NextResponse.json({ error: 'Failed to submit comment' }, { status: 500 });
  }
}

// PATCH /api/comments: Moderate comment (approve / unapprove)
export async function PATCH(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { id, approved } = body;

    if (!id || typeof approved !== 'boolean') {
      return NextResponse.json({ error: 'Comment ID and approved boolean status are required' }, { status: 400 });
    }

    const updated = await prisma.comment.update({
      where: { id },
      data: { approved },
    });

    return NextResponse.json({ success: true, comment: updated });
  } catch (err) {
    console.error('Error moderating comment:', err);
    return NextResponse.json({ error: 'Failed to update comment status' }, { status: 500 });
  }
}

// DELETE /api/comments: Remove comment permanently
export async function DELETE(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Comment ID is required' }, { status: 400 });
    }

    await prisma.comment.delete({ where: { id } });

    return NextResponse.json({ success: true, deletedId: id });
  } catch (err) {
    console.error('Error deleting comment:', err);
    return NextResponse.json({ error: 'Failed to delete comment' }, { status: 500 });
  }
}
