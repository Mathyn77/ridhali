import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import { ensureBaseCategoriesAndSettings } from '@/lib/seed-data';
import { getCategoryAdKey, getCategorySlotKeys, normalizePlacement } from '@/lib/advertisement-types';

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

    const previousCategory = await prisma.category.findUnique({ where: { id } });

    const category = await prisma.category.update({
      where: { id },
      data,
    });

    // Migrate any ads & 3rd-party slot configs if the category Name changed
    if (previousCategory) {
      const oldKey = getCategoryAdKey(previousCategory);
      const newKey = getCategoryAdKey(category);
      if (oldKey && newKey && oldKey !== newKey) {
        const keyMap: Record<string, string> = {
          [`homepage-category-${oldKey}`]: `homepage-category-${newKey}`,
          [`category-top-${oldKey}`]: `category-top-${newKey}`,
          [`category-left-${oldKey}`]: `category-left-${newKey}`,
          [`category-below-latest-${oldKey}`]: `category-below-latest-${newKey}`,
        };

        const adsSetting = await prisma.siteSetting.findUnique({
          where: { key: 'advertisements' },
        });
        if (adsSetting?.value) {
          try {
            const parsed = JSON.parse(adsSetting.value);
            const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.ads) ? parsed.ads : [];
            let changed = false;
            const migrated = list.map((ad: { position?: string }) => {
              const norm = normalizePlacement(ad.position || '');
              if (keyMap[norm]) {
                changed = true;
                return { ...ad, position: keyMap[norm] };
              }
              return ad;
            });
            if (changed) {
              await prisma.siteSetting.update({
                where: { key: 'advertisements' },
                data: { value: JSON.stringify(migrated) },
              });
            }
          } catch {
            // ignore malformed JSON
          }
        }

        const cfgSetting = await prisma.siteSetting.findUnique({
          where: { key: 'ad_slot_configs' },
        });
        if (cfgSetting?.value) {
          try {
            const parsed = JSON.parse(cfgSetting.value);
            if (parsed && typeof parsed === 'object') {
              let changed = false;
              for (const [oldSlot, newSlot] of Object.entries(keyMap)) {
                if (oldSlot in parsed) {
                  parsed[newSlot] = parsed[oldSlot];
                  delete parsed[oldSlot];
                  changed = true;
                }
              }
              if (changed) {
                await prisma.siteSetting.update({
                  where: { key: 'ad_slot_configs' },
                  data: { value: JSON.stringify(parsed) },
                });
              }
            }
          } catch {
            // ignore malformed JSON
          }
        }
      }
    }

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
    const existingCategory = await prisma.category.findUnique({ where: { id } });

    // Unlink any posts assigned to this category
    await prisma.post.updateMany({
      where: { categoryId: id },
      data: { categoryId: null },
    });

    await prisma.category.delete({
      where: { id },
    });

    // Automatically remove any ads & 3rd-party slot configs belonging to the deleted category
    if (existingCategory) {
      const removedSlotKeys = new Set([
        ...getCategorySlotKeys(existingCategory),
        ...(existingCategory.slug ? getCategorySlotKeys(existingCategory.slug) : []),
      ]);

      const adsSetting = await prisma.siteSetting.findUnique({
        where: { key: 'advertisements' },
      });
      if (adsSetting?.value) {
        try {
          const parsed = JSON.parse(adsSetting.value);
          const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.ads) ? parsed.ads : [];
          const kept = list.filter(
            (ad: { position?: string }) => !removedSlotKeys.has(normalizePlacement(ad.position || ''))
          );
          if (kept.length !== list.length) {
            await prisma.siteSetting.update({
              where: { key: 'advertisements' },
              data: { value: JSON.stringify(kept) },
            });
          }
        } catch {
          // ignore malformed JSON
        }
      }

      const cfgSetting = await prisma.siteSetting.findUnique({
        where: { key: 'ad_slot_configs' },
      });
      if (cfgSetting?.value) {
        try {
          const parsed = JSON.parse(cfgSetting.value);
          if (parsed && typeof parsed === 'object') {
            let changed = false;
            for (const key of removedSlotKeys) {
              if (key in parsed) {
                delete parsed[key];
                changed = true;
              }
            }
            if (changed) {
              await prisma.siteSetting.update({
                where: { key: 'ad_slot_configs' },
                data: { value: JSON.stringify(parsed) },
              });
            }
          }
        } catch {
          // ignore malformed JSON
        }
      }
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Category delete error:', err);
    return NextResponse.json({ error: 'Failed to delete category' }, { status: 500 });
  }
}

