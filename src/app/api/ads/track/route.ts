import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { AdvertisementRecord } from '@/lib/advertisement-types';

// POST /api/ads/track (Record genuine impression or click)
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, adId, type } = body;
    const targetId = id || adId;

    if (!targetId || (type !== 'impression' && type !== 'click')) {
      return NextResponse.json(
        { error: 'Valid ad ID and type (impression|click) required' },
        { status: 400 }
      );
    }

    const setting = await prisma.siteSetting.findUnique({
      where: { key: 'advertisements' },
    });

    if (!setting?.value) {
      return NextResponse.json({ error: 'No advertisements configured' }, { status: 404 });
    }

    let currentAds: AdvertisementRecord[] = [];
    try {
      const parsed = JSON.parse(setting.value);
      currentAds = Array.isArray(parsed) ? parsed : parsed.ads || [];
    } catch {
      return NextResponse.json({ error: 'Corrupt ad data' }, { status: 500 });
    }

    const adIndex = currentAds.findIndex((a) => a.id === targetId);
    if (adIndex === -1) {
      return NextResponse.json({ error: 'Advertisement not found' }, { status: 404 });
    }

    if (type === 'impression') {
      currentAds[adIndex].impressions = (currentAds[adIndex].impressions || 0) + 1;
    } else if (type === 'click') {
      currentAds[adIndex].clicks = (currentAds[adIndex].clicks || 0) + 1;
    }

    await prisma.siteSetting.update({
      where: { key: 'advertisements' },
      data: { value: JSON.stringify(currentAds) },
    });

    return NextResponse.json({
      success: true,
      id,
      type,
      impressions: currentAds[adIndex].impressions,
      clicks: currentAds[adIndex].clicks,
    });
  } catch (error) {
    console.error('Error tracking advertisement metric:', error);
    return NextResponse.json({ error: 'Failed to record tracking metric' }, { status: 500 });
  }
}
