import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser, requirePermission } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';

export async function GET() {
  const sections = await prisma.reusableSection.findMany({
    orderBy: { updatedAt: 'desc' },
    include: {
      createdBy: { select: { id: true, name: true, nameDv: true } },
    },
  });
  return NextResponse.json({ sections });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (
    !user ||
    (!hasPermission(user, 'manage_reusable_sections') &&
      !hasPermission(user, 'use_page_builder'))
  ) {
    return NextResponse.json(
      { error: 'Permission denied: manage_reusable_sections required' },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const {
      nameEn,
      nameDv,
      category,
      syncMode,
      descriptionEn,
      descriptionDv,
      blockType,
      blocksJson,
    } = body;

    if (!nameEn) {
      return NextResponse.json(
        { error: 'English section name is required' },
        { status: 400 }
      );
    }

    const slug =
      nameEn
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-') + `-${Math.floor(1000 + Math.random() * 9000)}`;

    const created = await prisma.reusableSection.create({
      data: {
        nameEn,
        nameDv: nameDv || nameEn,
        slug,
        category: category || 'GENERAL',
        syncMode: syncMode === 'COPY' ? 'COPY' : 'CENTRAL',
        descriptionEn: descriptionEn || null,
        descriptionDv: descriptionDv || null,
        blockType: blockType || 'hero',
        blocksJson:
          typeof blocksJson === 'string'
            ? blocksJson
            : JSON.stringify(blocksJson || []),
        createdById: user.id,
      },
      include: {
        createdBy: { select: { id: true, name: true, nameDv: true } },
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'CREATE_REUSABLE_SECTION',
        entity: 'ReusableSection',
        entityId: created.id,
        details: `Created reusable section "${created.nameEn}" (mode=${created.syncMode})`,
      },
    });

    return NextResponse.json({ section: created });
  } catch (err) {
    console.error('ReusableSection POST error:', err);
    return NextResponse.json(
      { error: 'Failed to save reusable section' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requirePermission('manage_reusable_sections');
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await req.json();
    const {
      id,
      nameEn,
      nameDv,
      category,
      syncMode,
      descriptionEn,
      descriptionDv,
      blocksJson,
    } = body;

    if (!id) {
      return NextResponse.json({ error: 'Section ID required' }, { status: 400 });
    }

    const existing = await prisma.reusableSection.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Reusable section not found' }, { status: 404 });
    }

    const nextBlocksStr =
      blocksJson !== undefined
        ? typeof blocksJson === 'string'
          ? blocksJson
          : JSON.stringify(blocksJson)
        : existing.blocksJson;

    const updated = await prisma.reusableSection.update({
      where: { id },
      data: {
        nameEn: nameEn ?? existing.nameEn,
        nameDv: nameDv ?? existing.nameDv,
        category: category ?? existing.category,
        syncMode: syncMode ?? existing.syncMode,
        descriptionEn:
          descriptionEn !== undefined ? descriptionEn : existing.descriptionEn,
        descriptionDv:
          descriptionDv !== undefined ? descriptionDv : existing.descriptionDv,
        blocksJson: nextBlocksStr,
      },
    });

    // If syncMode === 'CENTRAL', propagate changes to any Page/Post builderBlocks referencing reusableSectionId === updated.id
    let syncedPagesCount = 0;
    if (updated.syncMode === 'CENTRAL') {
      const parsedTemplateBlocks = JSON.parse(updated.blocksJson || '[]');
      const primaryTemplate = Array.isArray(parsedTemplateBlocks)
        ? parsedTemplateBlocks[0]
        : parsedTemplateBlocks;

      if (primaryTemplate) {
        const candidatePosts = await prisma.post.findMany({
          where: {
            useBuilder: true,
            builderBlocks: { contains: updated.id },
          },
        });

        for (const p of candidatePosts) {
          try {
            const pageBlocks = JSON.parse(p.builderBlocks || '[]');
            if (Array.isArray(pageBlocks)) {
              let modified = false;
              const updatedBlocks = pageBlocks.map((blk) => {
                if (blk.reusableSectionId === updated.id && blk.syncMode === 'CENTRAL') {
                  modified = true;
                  return {
                    ...blk,
                    type: primaryTemplate.type || blk.type,
                    style: primaryTemplate.style || blk.style,
                    data: primaryTemplate.data || blk.data,
                  };
                }
                return blk;
              });

              if (modified) {
                await prisma.post.update({
                  where: { id: p.id },
                  data: { builderBlocks: JSON.stringify(updatedBlocks) },
                });
                syncedPagesCount++;
              }
            }
          } catch {
            // ignore malformed JSON
          }
        }
      }
    }

    await prisma.auditLog.create({
      data: {
        userId: auth.user.id,
        action: 'UPDATE_REUSABLE_SECTION',
        entity: 'ReusableSection',
        entityId: updated.id,
        details: `Updated reusable section "${updated.nameEn}" (propagated to ${syncedPagesCount} central pages)`,
      },
    });

    return NextResponse.json({ section: updated, syncedPagesCount });
  } catch (err) {
    console.error('ReusableSection PATCH error:', err);
    return NextResponse.json(
      { error: 'Failed to update reusable section' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requirePermission('manage_reusable_sections');
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Section ID required' }, { status: 400 });
  }

  await prisma.reusableSection.delete({ where: { id } });
  return NextResponse.json({ success: true });
}

