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
    const { nameEn, nameDv, slug, descEn, descDv, color } = body;
    if (!nameEn || !nameDv) {
      return NextResponse.json({ error: 'Both English and Dhivehi names are required' }, { status: 400 });
    }

    const cleanSlug =
      (slug || nameEn)
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-') || `cat-${Date.now()}`;

    const category = await prisma.category.create({
      data: {
        slug: cleanSlug,
        nameEn,
        nameDv,
        descEn: descEn || null,
        descDv: descDv || null,
        color: color || '#0f172a',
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
    const { id, nameEn, nameDv, slug, descEn, descDv, color, order } = body;
    if (!id) {
      return NextResponse.json({ error: 'Category ID is required' }, { status: 400 });
    }

    const data: Record<string, any> = {};
    if (nameEn !== undefined) data.nameEn = nameEn;
    if (nameDv !== undefined) data.nameDv = nameDv;
    if (descEn !== undefined) data.descEn = descEn || null;
    if (descDv !== undefined) data.descDv = descDv || null;
    if (color !== undefined) data.color = color;
    if (order !== undefined) data.order = Number(order) || 0;
    if (slug) {
      data.slug = slug
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-');
    }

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

