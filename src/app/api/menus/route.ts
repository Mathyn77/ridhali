import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const location = searchParams.get('location');
    const publishedOnly = searchParams.get('publishedOnly') === 'true';

    const where: Record<string, unknown> = {};
    if (location) {
      where.location = location;
    }
    if (publishedOnly) {
      where.isActive = true;
      where.status = 'PUBLISHED';
    }

    const menus = await prisma.navigationMenu.findMany({
      where,
      orderBy: { createdAt: 'asc' },
      include: {
        items: {
          orderBy: { order: 'asc' },
          include: {
            page: {
              select: {
                id: true,
                slug: true,
                titleEn: true,
                titleDv: true,
                status: true,
                navVisibility: true,
              },
            },
            children: {
              orderBy: { order: 'asc' },
              include: {
                page: {
                  select: {
                    id: true,
                    slug: true,
                    titleEn: true,
                    titleDv: true,
                    status: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    return NextResponse.json({ menus });
  } catch (err) {
    console.error('Menu GET error:', err);
    return NextResponse.json({ error: 'Failed to retrieve navigation menus' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission('manage_menus');
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await req.json();
    const { action } = body;

    // 1. Create a new Navigation Menu container
    if (action === 'create_menu') {
      const { name, nameDv, location } = body;
      if (!name) {
        return NextResponse.json({ error: 'Menu name is required' }, { status: 400 });
      }
      const slug =
        name
          .toLowerCase()
          .replace(/[^a-z0-9\s-]/g, '')
          .trim()
          .replace(/\s+/g, '-') || `menu-${Date.now()}`;

      const created = await prisma.navigationMenu.create({
        data: {
          name,
          nameDv: nameDv || name,
          slug: `${slug}-${Math.floor(100 + Math.random() * 900)}`,
          location: location || 'PRIMARY_DESKTOP',
          status: 'DRAFT',
          isActive: true,
        },
        include: { items: true },
      });

      await prisma.auditLog.create({
        data: {
          userId: auth.user.id,
          action: 'CREATE_MENU',
          entity: 'NavigationMenu',
          entityId: created.id,
          details: `Created navigation menu "${created.name}" (${created.location})`,
        },
      });

      return NextResponse.json({ menu: created });
    }

    // 2. Add a Menu Item (Page, Category, or External Link)
    if (action === 'add_item') {
      const {
        menuId,
        parentId,
        labelEn,
        labelDv,
        type,
        pageId,
        url,
        target,
        showDesktop,
        showMobile,
        isVisible,
      } = body;

      if (!menuId || !labelEn) {
        return NextResponse.json(
          { error: 'menuId and English label are required' },
          { status: 400 }
        );
      }

      // Security: Validate custom / external links
      if (url) {
        const cleanUrl = url.trim();
        const isSafe =
          cleanUrl.startsWith('https://') ||
          cleanUrl.startsWith('http://') ||
          cleanUrl.startsWith('/') ||
          cleanUrl.startsWith('#');
        if (!isSafe) {
          return NextResponse.json(
            { error: 'Custom link destination must begin with https://, http://, /, or #' },
            { status: 400 }
          );
        }
      }

      const count = await prisma.menuItem.count({ where: { menuId } });

      const item = await prisma.menuItem.create({
        data: {
          menuId,
          parentId: parentId || null,
          labelEn,
          labelDv: labelDv || labelEn,
          type: type || 'PAGE',
          pageId: pageId || null,
          url: url || null,
          target: target === '_blank' ? '_blank' : '_self',
          order: count,
          isVisible: isVisible !== undefined ? Boolean(isVisible) : true,
          showDesktop: showDesktop !== undefined ? Boolean(showDesktop) : true,
          showMobile: showMobile !== undefined ? Boolean(showMobile) : true,
        },
        include: {
          page: { select: { id: true, slug: true, titleEn: true, titleDv: true, status: true } },
        },
      });

      // Mark menu as draft when modified
      await prisma.navigationMenu.update({
        where: { id: menuId },
        data: { status: 'DRAFT' },
      });

      return NextResponse.json({ item });
    }

    // 3. Save Draft (saves current menu item ordering/structure without pushing live)
    if (action === 'save_draft') {
      const { menuId, items } = body as {
        menuId: string;
        items?: Array<{
          id: string;
          order: number;
          parentId?: string | null;
          labelEn?: string;
          labelDv?: string;
          url?: string;
          target?: string;
          isVisible?: boolean;
          showDesktop?: boolean;
          showMobile?: boolean;
        }>;
      };

      if (!menuId) {
        return NextResponse.json({ error: 'menuId is required' }, { status: 400 });
      }

      if (Array.isArray(items)) {
        for (const it of items) {
          await prisma.menuItem.update({
            where: { id: it.id },
            data: {
              order: it.order,
              parentId: it.parentId !== undefined ? it.parentId || null : undefined,
              labelEn: it.labelEn !== undefined ? it.labelEn : undefined,
              labelDv: it.labelDv !== undefined ? it.labelDv : undefined,
              url: it.url !== undefined ? it.url : undefined,
              target: it.target !== undefined ? it.target : undefined,
              isVisible: it.isVisible !== undefined ? Boolean(it.isVisible) : undefined,
              showDesktop: it.showDesktop !== undefined ? Boolean(it.showDesktop) : undefined,
              showMobile: it.showMobile !== undefined ? Boolean(it.showMobile) : undefined,
            },
          });
        }
      }

      await prisma.navigationMenu.update({
        where: { id: menuId },
        data: { status: 'DRAFT', updatedAt: new Date() },
      });

      return NextResponse.json({ success: true, message: 'Menu draft saved successfully.' });
    }

    // 4. Publish Menu (Makes navigation live on public website)
    if (action === 'publish_menu') {
      const { menuId } = body;
      if (!menuId) {
        return NextResponse.json({ error: 'menuId is required' }, { status: 400 });
      }

      // Fetch the full working hierarchy of visible menu items
      const targetMenu = await prisma.navigationMenu.findUnique({
        where: { id: menuId },
        include: {
          items: {
            where: { isVisible: true },
            orderBy: { order: 'asc' },
            include: {
              page: {
                select: { id: true, slug: true, titleEn: true, titleDv: true, status: true },
              },
            },
          },
        },
      });

      if (!targetMenu) {
        return NextResponse.json({ error: 'Menu not found' }, { status: 404 });
      }

      // Build structured nested tree for the published snapshot
      const topItems = targetMenu.items.filter((i) => !i.parentId);
      const publishedTree = topItems.map((item) => {
        const children = targetMenu.items.filter((i) => i.parentId === item.id);
        const resolvedUrl =
          item.type === 'PAGE' && item.page ? `/article/${item.page.slug}` : item.url || '/';
        return {
          id: item.id,
          labelEn: item.labelEn,
          labelDv: item.labelDv,
          type: item.type,
          url: resolvedUrl,
          target: item.target,
          showDesktop: item.showDesktop,
          showMobile: item.showMobile,
          children: children.map((c) => ({
            id: c.id,
            labelEn: c.labelEn,
            labelDv: c.labelDv,
            type: c.type,
            url: c.type === 'PAGE' && c.page ? `/article/${c.page.slug}` : c.url || '/',
            target: c.target,
            showDesktop: c.showDesktop,
            showMobile: c.showMobile,
          })),
        };
      });

      // Update menu state and commit snapshot
      const updated = await prisma.navigationMenu.update({
        where: { id: menuId },
        data: {
          status: 'PUBLISHED',
          isActive: true,
          publishedData: JSON.stringify(publishedTree),
          updatedAt: new Date(),
        },
      });

      await prisma.auditLog.create({
        data: {
          userId: auth.user.id,
          action: 'PUBLISH_MENU',
          entity: 'NavigationMenu',
          entityId: targetMenu.id,
          details: `Published navigation menu "${targetMenu.name}" with ${targetMenu.items.length} items to location ${targetMenu.location}.`,
        },
      });

      return NextResponse.json({
        success: true,
        message: 'Navigation published to live public website.',
        menu: updated,
      });
    }

    return NextResponse.json({ error: 'Unknown menu action' }, { status: 400 });
  } catch (err) {
    console.error('Menu POST error:', err);
    return NextResponse.json({ error: 'Failed to process menu action' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requirePermission('manage_menus');
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await req.json();
    const { action } = body;

    if (action === 'rename_menu') {
      const { menuId, name, nameDv, location, isActive } = body;
      const updated = await prisma.navigationMenu.update({
        where: { id: menuId },
        data: {
          name: name !== undefined ? name : undefined,
          nameDv: nameDv !== undefined ? nameDv : undefined,
          location: location !== undefined ? location : undefined,
          isActive: isActive !== undefined ? Boolean(isActive) : undefined,
        },
      });
      return NextResponse.json({ menu: updated });
    }

    if (action === 'update_item') {
      const {
        itemId,
        labelEn,
        labelDv,
        url,
        parentId,
        order,
        isVisible,
        showDesktop,
        showMobile,
        target,
        type,
        pageId,
      } = body;

      if (url) {
        const cleanUrl = url.trim();
        const isSafe =
          cleanUrl.startsWith('https://') ||
          cleanUrl.startsWith('http://') ||
          cleanUrl.startsWith('/') ||
          cleanUrl.startsWith('#');
        if (!isSafe) {
          return NextResponse.json(
            { error: 'Custom link destination must begin with https://, http://, /, or #' },
            { status: 400 }
          );
        }
      }

      const updated = await prisma.menuItem.update({
        where: { id: itemId },
        data: {
          labelEn: labelEn !== undefined ? labelEn : undefined,
          labelDv: labelDv !== undefined ? labelDv : undefined,
          url: url !== undefined ? url : undefined,
          type: type !== undefined ? type : undefined,
          pageId: pageId !== undefined ? pageId || null : undefined,
          parentId: parentId !== undefined ? parentId || null : undefined,
          order: order !== undefined ? Number(order) : undefined,
          isVisible: isVisible !== undefined ? Boolean(isVisible) : undefined,
          showDesktop: showDesktop !== undefined ? Boolean(showDesktop) : undefined,
          showMobile: showMobile !== undefined ? Boolean(showMobile) : undefined,
          target: target !== undefined ? target : undefined,
        },
      });
      return NextResponse.json({ item: updated });
    }

    if (action === 'reorder_items') {
      const { items } = body as {
        items: Array<{ id: string; order: number; parentId?: string | null }>;
      };
      if (Array.isArray(items)) {
        for (const entry of items) {
          await prisma.menuItem.update({
            where: { id: entry.id },
            data: {
              order: entry.order,
              parentId: entry.parentId !== undefined ? entry.parentId || null : undefined,
            },
          });
        }
      }
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Invalid menu update action' }, { status: 400 });
  } catch (err) {
    console.error('Menu PATCH error:', err);
    return NextResponse.json({ error: 'Failed to update menu' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requirePermission('manage_menus');
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(req.url);
  const menuId = searchParams.get('menuId');
  const itemId = searchParams.get('itemId');

  if (itemId) {
    await prisma.menuItem.delete({ where: { id: itemId } });
    return NextResponse.json({ success: true });
  }

  if (menuId) {
    await prisma.navigationMenu.delete({ where: { id: menuId } });
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: 'menuId or itemId required' }, { status: 400 });
}
