import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import { ensureBaseCategoriesAndSettings } from '@/lib/seed-data';

export async function GET() {
  await ensureBaseCategoriesAndSettings();
  const categories = await prisma.category.findMany({
    orderBy: { order: 'asc' },
    include: {
      _count: { select: { posts: true } },
    },
  });
  return NextResponse.json({ categories });
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission('manage_categories');
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await req.json();
    const { name, displayName, nameEn, nameDv, slug } = body;
    const finalName = String(name ?? nameEn ?? nameDv ?? '').trim();
    const finalDisplayName = String(displayName ?? nameDv ?? finalName).trim() || finalName;

    if (!finalName) {
      return NextResponse.json({ error: 'Category name is required' }, { status: 400 });
    }

    const baseSlug =
      String(slug || finalName)
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-') || `cat-${Date.now()}`;

    let cleanSlug = baseSlug;
    const existing = await prisma.category.findUnique({ where: { slug: cleanSlug } });
    if (existing) {
      cleanSlug = `${baseSlug}-${Math.floor(1000 + Math.random() * 9000)}`;
    }

    const category = await prisma.category.create({
      data: {
        slug: cleanSlug,
        nameEn: finalName,
        nameDv: finalDisplayName,
        descEn: null,
        descDv: null,
        color: '#0f172a',
      },
    });

    return NextResponse.json({ category });
  } catch (err) {
    console.error('Category create error:', err);
    return NextResponse.json({ error: 'Failed to create category' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requirePermission('manage_categories');
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await req.json();
    const { id, name, displayName, nameEn, nameDv, order } = body;
    if (!id) {
      return NextResponse.json({ error: 'Category ID is required' }, { status: 400 });
    }

    const data: Record<string, any> = {};
    const resolvedName = name !== undefined ? name : nameEn;
    const resolvedDisplayName = displayName !== undefined ? displayName : nameDv;

    if (resolvedName !== undefined) {
      const trimmed = String(resolvedName).trim();
      if (!trimmed) {
        return NextResponse.json({ error: 'Category name is required' }, { status: 400 });
      }
      data.nameEn = trimmed;
      if (resolvedDisplayName === undefined || !String(resolvedDisplayName).trim()) {
        data.nameDv = trimmed;
      }
    }
    if (resolvedDisplayName !== undefined && String(resolvedDisplayName).trim()) {
      data.nameDv = String(resolvedDisplayName).trim();
    }
    if (order !== undefined) data.order = Number(order) || 0;

    const category = await prisma.category.update({
      where: { id },
      data,
    });

    return NextResponse.json({ category });
  } catch (err) {
    console.error('Category update error:', err);
    return NextResponse.json({ error: 'Failed to update category' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requirePermission('manage_categories');
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Category ID is required' }, { status: 400 });
  }

  try {
    // Unlink any posts assigned to this category
    await prisma.post.updateMany({
      where: { categoryId: id },
      data: { categoryId: null },
    });

    await prisma.category.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Category delete error:', err);
    return NextResponse.json({ error: 'Failed to delete category' }, { status: 500 });
  }
}

