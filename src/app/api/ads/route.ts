import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';

export interface AdvertisementRecord {
  id: string;
  title: string;
  advertiser?: string;
  description?: string;
  imageUrl: string;
  destinationUrl: string;
  position: 'Homepage Banner' | 'Top Banner' | 'Sidebar' | 'Footer' | 'Article Content';
  status: 'Active' | 'Inactive' | 'Scheduled' | 'Expired';
  startDate?: string; // YYYY-MM-DD
  endDate?: string;   // YYYY-MM-DD
  enableScheduling?: boolean;
  targetBlank?: boolean;
  impressions: number;
  clicks: number;
  createdAt: string;
  updatedAt: string;
}

// Helper to determine if an ad is currently eligible to be displayed on public website
function isAdActiveAndCurrent(ad: AdvertisementRecord): boolean {
  if (ad.status !== 'Active') return false;
  if (!ad.enableScheduling) return true;

  const today = new Date().toISOString().split('T')[0];
  if (ad.startDate && ad.startDate > today) {
    return false; // Not started yet (scheduled)
  }
  if (ad.endDate && ad.endDate < today) {
    return false; // Expired
  }
  return true;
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

    let ads: AdvertisementRecord[] = [];
    if (setting?.value) {
      try {
        const parsed = JSON.parse(setting.value);
        if (Array.isArray(parsed)) {
          ads = parsed;
        } else if (Array.isArray(parsed.ads)) {
          ads = parsed.ads;
        }
      } catch (e) {
        console.error('Error parsing advertisements setting:', e);
      }
    }

    // Auto-update status for scheduled/expired ads
    const today = new Date().toISOString().split('T')[0];
    ads = ads.map((ad) => {
      if (ad.enableScheduling && ad.status !== 'Inactive') {
        if (ad.endDate && ad.endDate < today) {
          return { ...ad, status: 'Expired' };
        }
        if (ad.startDate && ad.startDate > today) {
          return { ...ad, status: 'Scheduled' };
        }
        if ((!ad.startDate || ad.startDate <= today) && (!ad.endDate || ad.endDate >= today)) {
          return { ...ad, status: 'Active' };
        }
      }
      return ad;
    });

    if (publicOnly) {
      const activeAds = ads.filter(isAdActiveAndCurrent);
      if (positionFilter) {
        return NextResponse.json({
          ads: activeAds.filter((a) => a.position === positionFilter),
        });
      }
      return NextResponse.json({ ads: activeAds });
    }

    // Admin filtering
    let filtered = ads;
    if (positionFilter && positionFilter !== 'ALL') {
      filtered = filtered.filter((a) => a.position === positionFilter);
    }
    if (statusFilter && statusFilter !== 'ALL') {
      filtered = filtered.filter((a) => a.status === statusFilter);
    }
    if (query) {
      filtered = filtered.filter(
        (a) =>
          a.title.toLowerCase().includes(query) ||
          (a.advertiser && a.advertiser.toLowerCase().includes(query)) ||
          (a.description && a.description.toLowerCase().includes(query))
      );
    }

    return NextResponse.json({
      ads: filtered,
      totalCount: ads.length,
      activeCount: ads.filter((a) => a.status === 'Active').length,
      inactiveCount: ads.filter((a) => a.status === 'Inactive').length,
      scheduledCount: ads.filter((a) => a.status === 'Scheduled').length,
      expiredCount: ads.filter((a) => a.status === 'Expired').length,
      totalImpressions: ads.reduce((sum, a) => sum + (a.impressions || 0), 0),
      totalClicks: ads.reduce((sum, a) => sum + (a.clicks || 0), 0),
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
      destinationUrl,
      position,
      status,
      startDate,
      endDate,
      enableScheduling,
      targetBlank,
    } = body;

    if (!title?.trim()) {
      return NextResponse.json({ error: 'Advertisement title is required' }, { status: 400 });
    }
    if (!imageUrl?.trim()) {
      return NextResponse.json({ error: 'Banner image is required' }, { status: 400 });
    }
    if (!destinationUrl?.trim()) {
      return NextResponse.json({ error: 'Destination URL is required' }, { status: 400 });
    }
    if (!position) {
      return NextResponse.json({ error: 'Display position is required' }, { status: 400 });
    }

    if (enableScheduling && startDate && endDate && endDate < startDate) {
      return NextResponse.json({ error: 'End Date cannot be earlier than Start Date' }, { status: 400 });
    }

    // Determine initial status based on schedule
    let finalStatus: AdvertisementRecord['status'] = status || 'Active';
    const today = new Date().toISOString().split('T')[0];
    if (enableScheduling && finalStatus !== 'Inactive') {
      if (startDate && startDate > today) {
        finalStatus = 'Scheduled';
      } else if (endDate && endDate < today) {
        finalStatus = 'Expired';
      } else {
        finalStatus = 'Active';
      }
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

    const newAd: AdvertisementRecord = {
      id: `ad_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      title: title.trim(),
      advertiser: advertiser?.trim() || undefined,
      description: description?.trim() || undefined,
      imageUrl: imageUrl.trim(),
      destinationUrl: destinationUrl.trim(),
      position: position as AdvertisementRecord['position'],
      status: finalStatus,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      enableScheduling: !!enableScheduling,
      targetBlank: targetBlank !== false,
      impressions: 0,
      clicks: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const updatedAds = [newAd, ...currentAds];

    await prisma.siteSetting.upsert({
      where: { key: 'advertisements' },
      update: { value: JSON.stringify(updatedAds) },
      create: { key: 'advertisements', value: JSON.stringify(updatedAds) },
    });

    // Create Audit Log
    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'CREATE_ADVERTISEMENT',
        entity: 'Advertisement',
        entityId: newAd.id,
        details: `Created advertisement "${newAd.title}" at position "${newAd.position}"`,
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

    // Determine status if scheduling or status was updated
    let finalStatus = updates.status || existingAd.status;
    const today = new Date().toISOString().split('T')[0];
    const enableScheduling = updates.enableScheduling !== undefined ? updates.enableScheduling : existingAd.enableScheduling;
    const startDate = updates.startDate !== undefined ? updates.startDate : existingAd.startDate;
    const endDate = updates.endDate !== undefined ? updates.endDate : existingAd.endDate;

    if (enableScheduling && finalStatus !== 'Inactive') {
      if (startDate && startDate > today) {
        finalStatus = 'Scheduled';
      } else if (endDate && endDate < today) {
        finalStatus = 'Expired';
      } else {
        finalStatus = 'Active';
      }
    }

    const updatedAd: AdvertisementRecord = {
      ...existingAd,
      ...updates,
      status: finalStatus,
      updatedAt: new Date().toISOString(),
    };

    currentAds[existingIndex] = updatedAd;

    await prisma.siteSetting.upsert({
      where: { key: 'advertisements' },
      update: { value: JSON.stringify(currentAds) },
      create: { key: 'advertisements', value: JSON.stringify(currentAds) },
    });

    // Create Audit Log
    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'UPDATE_ADVERTISEMENT',
        entity: 'Advertisement',
        entityId: updatedAd.id,
        details: `Updated advertisement "${updatedAd.title}"`,
      },
    });

    return NextResponse.json({ ad: updatedAd });
  } catch (error) {
    console.error('Error updating advertisement:', error);
    return NextResponse.json({ error: 'Failed to update advertisement' }, { status: 500 });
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

    // Create Audit Log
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

