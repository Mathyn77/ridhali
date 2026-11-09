import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { AdvertisementRecord } from '@/app/api/ads/route';

// POST /api/ads/track (Record genuine impression or click)
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, type } = body;

    if (!id || (type !== 'impression' && type !== 'click')) {
      return NextResponse.json({ error: 'Valid ad ID and type (impression|click) required' }, { status: 400 });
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

    const adIndex = currentAds.findIndex((a) => a.id === id);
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

    return NextResponse.json({ success: true, id, type });
  } catch (error) {
    console.error('Error tracking advertisement metric:', error);
    return NextResponse.json({ error: 'Failed to record tracking metric' }, { status: 500 });
  }
}

