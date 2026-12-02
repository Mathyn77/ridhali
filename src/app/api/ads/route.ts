import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';
import {
  AdvertisementRecord,
  AdSlotThirdPartyConfig,
  AdStatus,
  computeAdStatus,
  normalizePlacement,
  isAdActiveForPublic,
} from '@/lib/advertisement-types';

export const dynamic = 'force-dynamic';

export type { AdvertisementRecord };

async function loadSlotConfigs(): Promise<Record<string, AdSlotThirdPartyConfig>> {
  const cfgSetting = await prisma.siteSetting.findUnique({
    where: { key: 'ad_slot_configs' },
  });
  if (!cfgSetting?.value) return {};
  try {
    const parsed = JSON.parse(cfgSetting.value);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

// GET /api/ads
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const publicOnly = searchParams.get('publicOnly') === 'true';
  const positionFilter = searchParams.get('position');
  const statusFilter = searchParams.get('status');
  const query = searchParams.get('q')?.toLowerCase();

  try {
    const setting = await prisma.siteSetting.findUnique({
      where: { key: 'advertisements' },
    });

    let rawAds: AdvertisementRecord[] = [];
    if (setting?.value) {
      try {
        const parsed = JSON.parse(setting.value);
        if (Array.isArray(parsed)) {
          rawAds = parsed;
        } else if (Array.isArray(parsed.ads)) {
          rawAds = parsed.ads;
        }
      } catch (e) {
        console.error('Error parsing advertisements setting:', e);
      }
    }

    // Normalize and compute dynamic statuses
    const ads: AdvertisementRecord[] = rawAds.map((ad) => {
      const computedStatus = computeAdStatus(ad);
      return {
        ...ad,
        desktopImageUrl: ad.desktopImageUrl || ad.imageUrl || '',
        imageUrl: ad.desktopImageUrl || ad.imageUrl || '',
        mobileImageUrl: ad.mobileImageUrl || undefined,
        status: computedStatus,
        priority: typeof ad.priority === 'number' ? ad.priority : 5,
        displayOrder: typeof ad.displayOrder === 'number' ? ad.displayOrder : 0,
        impressions: ad.impressions || 0,
        clicks: ad.clicks || 0,
      };
    });

    const slotConfigs = await loadSlotConfigs();

    // Public delivery endpoint
    if (publicOnly) {
      let activeAds = ads.filter((a) => a.status === 'Active');

      if (positionFilter) {
        const normFilter = normalizePlacement(positionFilter);
        activeAds = activeAds.filter(
          (a) => normalizePlacement(a.position) === normFilter || a.position === positionFilter
        );
      }

      // Sort by priority (descending) and displayOrder (ascending)
      activeAds.sort((a, b) => {
        const prioDiff = (b.priority || 5) - (a.priority || 5);
        if (prioDiff !== 0) return prioDiff;
        return (a.displayOrder || 0) - (b.displayOrder || 0);
      });

      const normPos = positionFilter ? normalizePlacement(positionFilter) : '';
      const slotCfg =
        (positionFilter && slotConfigs[positionFilter]) ||
        (normPos && slotConfigs[normPos]) ||
        null;

      // If this slot is explicitly disabled in Ads Manager, return no ads so website hides it (or shows news fallback)
      if (slotCfg && slotCfg.slotActive === false) {
        return NextResponse.json({ ads: [], thirdParty: null, disabled: true });
      }

      const thirdParty = slotCfg;

      return NextResponse.json({ ads: activeAds, thirdParty });
    }

    // Admin view filtering
    let filtered = ads;

    if (positionFilter && positionFilter !== 'ALL') {
      const normFilter = normalizePlacement(positionFilter);
      filtered = filtered.filter(
        (a) => normalizePlacement(a.position) === normFilter || a.position === positionFilter
      );
    }

    if (statusFilter && statusFilter !== 'ALL') {
      filtered = filtered.filter((a) => a.status === statusFilter);
    }

    if (query) {
      filtered = filtered.filter(
        (a) =>
          a.title.toLowerCase().includes(query) ||
          (a.advertiser && a.advertiser.toLowerCase().includes(query)) ||
          (a.destinationUrl && a.destinationUrl.toLowerCase().includes(query)) ||
          (a.position && a.position.toLowerCase().includes(query))
      );
    }

    // Sort: newest or priority
    filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const totalImpressions = ads.reduce((sum, a) => sum + (a.impressions || 0), 0);
    const totalClicks = ads.reduce((sum, a) => sum + (a.clicks || 0), 0);
    const averageCtr =
      totalImpressions > 0 ? Number(((totalClicks / totalImpressions) * 100).toFixed(2)) : 0;

    return NextResponse.json({
      ads: filtered,
      slotConfigs,
      totalCount: ads.length,
      activeCount: ads.filter((a) => a.status === 'Active').length,
      pausedCount: ads.filter((a) => a.status === 'Paused').length,
      scheduledCount: ads.filter((a) => a.status === 'Scheduled').length,
      expiredCount: ads.filter((a) => a.status === 'Expired').length,
      totalImpressions,
      totalClicks,
      averageCtr,
    });
  } catch (error) {
    console.error('Error fetching advertisements:', error);
    return NextResponse.json({ error: 'Failed to retrieve advertisements' }, { status: 500 });
  }
}

// POST /api/ads (Create)
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized: Authentication required' }, { status: 401 });
  }

  const canManage =
    user.role === 'SUPER_ADMIN' ||
    user.role === 'ADMIN' ||
    hasPermission(user, 'manage_appearance') ||
    hasPermission(user, 'manage_settings');

  if (!canManage) {
    return NextResponse.json({ error: 'Forbidden: Insufficient permissions' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const {
      title,
      advertiser,
      description,
      imageUrl,
      desktopImageUrl,
      mobileImageUrl,
      destinationUrl,
      position,
      status,
      startDate,
      endDate,
      enableScheduling,
      priority,
      displayOrder,
      targetBlank,
    } = body;

    if (!title?.trim()) {
      return NextResponse.json({ error: 'Advertisement title is required' }, { status: 400 });
    }

    const effectiveDesktopImage = (desktopImageUrl || imageUrl || '').trim();
    if (!effectiveDesktopImage) {
      return NextResponse.json({ error: 'Desktop banner image is required' }, { status: 400 });
    }

    if (!destinationUrl?.trim()) {
      return NextResponse.json({ error: 'Destination URL is required' }, { status: 400 });
    }

    if (!position) {
      return NextResponse.json({ error: 'Advertisement placement position is required' }, { status: 400 });
    }

    if (enableScheduling && startDate && endDate && endDate < startDate) {
      return NextResponse.json({ error: 'End Date cannot be earlier than Start Date' }, { status: 400 });
    }

    const setting = await prisma.siteSetting.findUnique({
      where: { key: 'advertisements' },
    });

    let currentAds: AdvertisementRecord[] = [];
    if (setting?.value) {
      try {
        const parsed = JSON.parse(setting.value);
        currentAds = Array.isArray(parsed) ? parsed : parsed.ads || [];
      } catch (e) {
        currentAds = [];
      }
    }

    const initialStatus: AdStatus = status === 'Paused' || status === 'Inactive' ? 'Paused' : 'Active';

    const newAd: AdvertisementRecord = {
      id: `ad_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      title: title.trim(),
      advertiser: advertiser?.trim() || undefined,
      description: description?.trim() || undefined,
      desktopImageUrl: effectiveDesktopImage,
      mobileImageUrl: mobileImageUrl?.trim() || undefined,
      imageUrl: effectiveDesktopImage,
      destinationUrl: destinationUrl.trim(),
      position: position,
      status: initialStatus,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      enableScheduling: !!enableScheduling,
      priority: typeof priority === 'number' ? Math.max(1, Math.min(10, priority)) : 5,
      displayOrder: typeof displayOrder === 'number' ? displayOrder : 0,
      targetBlank: targetBlank !== false,
      impressions: 0,
      clicks: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Recalculate dynamic status if scheduling is enabled
    newAd.status = computeAdStatus(newAd);

    const updatedAds = [newAd, ...currentAds];

    await prisma.siteSetting.upsert({
      where: { key: 'advertisements' },
      update: { value: JSON.stringify(updatedAds) },
      create: { key: 'advertisements', value: JSON.stringify(updatedAds) },
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'CREATE_ADVERTISEMENT',
        entity: 'Advertisement',
        entityId: newAd.id,
        details: `Created advertisement "${newAd.title}" for placement "${newAd.position}"`,
      },
    });

    return NextResponse.json({ ad: newAd }, { status: 201 });
  } catch (error) {
    console.error('Error creating advertisement:', error);
    return NextResponse.json({ error: 'Failed to create advertisement' }, { status: 500 });
  }
}

// PUT /api/ads (Update)
export async function PUT(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized: Authentication required' }, { status: 401 });
  }

  const canManage =
    user.role === 'SUPER_ADMIN' ||
    user.role === 'ADMIN' ||
    hasPermission(user, 'manage_appearance') ||
    hasPermission(user, 'manage_settings');

  if (!canManage) {
    return NextResponse.json({ error: 'Forbidden: Insufficient permissions' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const { id, ...updates } = body;

    if (!id) {
      return NextResponse.json({ error: 'Advertisement ID is required for update' }, { status: 400 });
    }

    if (updates.enableScheduling && updates.startDate && updates.endDate && updates.endDate < updates.startDate) {
      return NextResponse.json({ error: 'End Date cannot be earlier than Start Date' }, { status: 400 });
    }

    const setting = await prisma.siteSetting.findUnique({
      where: { key: 'advertisements' },
    });

    let currentAds: AdvertisementRecord[] = [];
    if (setting?.value) {
      try {
        const parsed = JSON.parse(setting.value);
        currentAds = Array.isArray(parsed) ? parsed : parsed.ads || [];
      } catch (e) {
        currentAds = [];
      }
    }

    const existingIndex = currentAds.findIndex((a) => a.id === id);
    if (existingIndex === -1) {
      return NextResponse.json({ error: 'Advertisement not found' }, { status: 404 });
    }

    const existingAd = currentAds[existingIndex];

    const effectiveDesktop = updates.desktopImageUrl || updates.imageUrl || existingAd.desktopImageUrl || existingAd.imageUrl;

    const mergedAd: AdvertisementRecord = {
      ...existingAd,
      ...updates,
      desktopImageUrl: effectiveDesktop,
      imageUrl: effectiveDesktop,
      mobileImageUrl: updates.mobileImageUrl !== undefined ? updates.mobileImageUrl : existingAd.mobileImageUrl,
      updatedAt: new Date().toISOString(),
    };

    // Compute dynamic status
    mergedAd.status = computeAdStatus(mergedAd);

    currentAds[existingIndex] = mergedAd;

    await prisma.siteSetting.upsert({
      where: { key: 'advertisements' },
      update: { value: JSON.stringify(currentAds) },
      create: { key: 'advertisements', value: JSON.stringify(currentAds) },
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'UPDATE_ADVERTISEMENT',
        entity: 'Advertisement',
        entityId: mergedAd.id,
        details: `Updated advertisement "${mergedAd.title}" (status: ${mergedAd.status})`,
      },
    });

    return NextResponse.json({ ad: mergedAd });
  } catch (error) {
    console.error('Error updating advertisement:', error);
    return NextResponse.json({ error: 'Failed to update advertisement' }, { status: 500 });
  }
}

// PATCH /api/ads (Update 3rd-party Ads Manager config per slot)
export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized: Authentication required' }, { status: 401 });
  }

  const canManage =
    user.role === 'SUPER_ADMIN' ||
    user.role === 'ADMIN' ||
    hasPermission(user, 'manage_appearance') ||
    hasPermission(user, 'manage_settings');

  if (!canManage) {
    return NextResponse.json({ error: 'Forbidden: Insufficient permissions' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const slotKey = String(body.slotKey || '').trim();

    if (!slotKey) {
      return NextResponse.json({ error: 'Slot key is required' }, { status: 400 });
    }

    const slotConfigs = await loadSlotConfigs();
    const existing = slotConfigs[slotKey] || { enabled: false, code: '', slotActive: true };
    const enabled = body.enabled !== undefined ? Boolean(body.enabled) : Boolean(existing.enabled);
    const code = typeof body.code === 'string' ? body.code : (existing.code || '');
    const slotActive =
      body.slotActive !== undefined ? Boolean(body.slotActive) : existing.slotActive !== false;

    slotConfigs[slotKey] = { enabled, code, slotActive };

    await prisma.siteSetting.upsert({
      where: { key: 'ad_slot_configs' },
      update: { value: JSON.stringify(slotConfigs) },
      create: { key: 'ad_slot_configs', value: JSON.stringify(slotConfigs) },
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'UPDATE_AD_SLOT_CONFIG',
        entity: 'AdSlot',
        entityId: slotKey,
        details: `Updated ad slot "${slotKey}" (slotActive=${slotActive}, thirdParty=${enabled})`,
      },
    });

    return NextResponse.json({ slotKey, config: slotConfigs[slotKey], slotConfigs });
  } catch (error) {
    console.error('Error updating ad slot config:', error);
    return NextResponse.json({ error: 'Failed to update ad slot settings' }, { status: 500 });
  }
}

// DELETE /api/ads?id=...
export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized: Authentication required' }, { status: 401 });
  }

  const canManage =
    user.role === 'SUPER_ADMIN' ||
    user.role === 'ADMIN' ||
    hasPermission(user, 'manage_appearance') ||
    hasPermission(user, 'manage_settings');

  if (!canManage) {
    return NextResponse.json({ error: 'Forbidden: Insufficient permissions' }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Advertisement ID is required for deletion' }, { status: 400 });
    }

    const setting = await prisma.siteSetting.findUnique({
      where: { key: 'advertisements' },
    });

    let currentAds: AdvertisementRecord[] = [];
    if (setting?.value) {
      try {
        const parsed = JSON.parse(setting.value);
        currentAds = Array.isArray(parsed) ? parsed : parsed.ads || [];
      } catch (e) {
        currentAds = [];
      }
    }

    const deletedAd = currentAds.find((a) => a.id === id);
    if (!deletedAd) {
      return NextResponse.json({ error: 'Advertisement not found' }, { status: 404 });
    }

    const filteredAds = currentAds.filter((a) => a.id !== id);

    await prisma.siteSetting.upsert({
      where: { key: 'advertisements' },
      update: { value: JSON.stringify(filteredAds) },
      create: { key: 'advertisements', value: JSON.stringify(filteredAds) },
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'DELETE_ADVERTISEMENT',
        entity: 'Advertisement',
        entityId: id,
        details: `Deleted advertisement "${deletedAd.title}"`,
      },
    });

    return NextResponse.json({ success: true, deletedId: id });
  } catch (error) {
    console.error('Error deleting advertisement:', error);
    return NextResponse.json({ error: 'Failed to delete advertisement' }, { status: 500 });
  }
}
