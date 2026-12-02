'use client';

import React, { useEffect, useState, useRef } from 'react';
import { AdPlacementKey, AdSlotThirdPartyConfig, AdvertisementRecord } from '@/lib/advertisement-types';

export type AdBannerPosition =
  | AdPlacementKey
  | 'Homepage Banner'
  | 'Top Banner'
  | 'Sidebar'
  | 'Footer'
  | 'Article Content'
  | string;

interface AdBannerProps {
  position: AdBannerPosition;
  className?: string;
  hideOnMobile?: boolean;
  variant?: 'banner' | 'side' | 'tall';
  fallback?: React.ReactNode;
  onAvailabilityChange?: (hasAd: boolean) => void;
}

export function AdBanner({
  position,
  className = '',
  hideOnMobile = false,
  variant,
  fallback = null,
  onAvailabilityChange,
}: AdBannerProps) {
  const [ad, setAd] = useState<AdvertisementRecord | null>(null);
  const [thirdParty, setThirdParty] = useState<AdSlotThirdPartyConfig | null>(null);
  const [loaded, setLoaded] = useState<boolean>(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const impressionTrackedRef = useRef<boolean>(false);

  useEffect(() => {
    let isMounted = true;
    setAd(null);
    setThirdParty(null);
    setLoaded(false);
    impressionTrackedRef.current = false;

    async function fetchAd() {
      let available = false;
      try {
        const res = await fetch(`/api/ads?publicOnly=true&position=${encodeURIComponent(position)}`, {
          cache: 'no-store',
        });
        if (!res.ok) return;
        const data = await res.json();
        const ads: AdvertisementRecord[] = data.ads || [];
        const tp: AdSlotThirdPartyConfig | null = data.thirdParty || null;

        if (isMounted) {
          if (tp && tp.enabled && tp.code && tp.code.trim()) {
            setThirdParty(tp);
            available = true;
          } else if (ads.length > 0) {
            // Weighted rotation by priority (higher priority ads get higher probability)
            const totalWeight = ads.reduce((sum, a) => sum + (Math.max(1, a.priority || 5)), 0);
            let random = Math.random() * totalWeight;
            let selectedAd = ads[0];

            for (const item of ads) {
              const weight = Math.max(1, item.priority || 5);
              if (random < weight) {
                selectedAd = item;
                break;
              }
              random -= weight;
            }

            setAd(selectedAd);
            available = true;
          }
        }
      } catch {
        // Silently fail if offline or network unavailable
      } finally {
        if (isMounted) {
          setLoaded(true);
          onAvailabilityChange?.(available);
        }
      }
    }

    fetchAd();
    return () => {
      isMounted = false;
    };
  }, [position]);

  // Genuine View Impression Tracking via IntersectionObserver
  useEffect(() => {
    if (!ad?.id || impressionTrackedRef.current) return;

    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      if (!impressionTrackedRef.current) {
        impressionTrackedRef.current = true;
        fetch('/api/ads/track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: ad.id, type: 'impression' }),
        }).catch(() => {});
      }
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry && entry.isIntersecting && !impressionTrackedRef.current) {
          impressionTrackedRef.current = true;
          fetch('/api/ads/track', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: ad.id, type: 'impression' }),
          }).catch(() => {});
          observer.disconnect();
        }
      },
      { threshold: 0.25 }
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, [ad?.id]);

  const handleClick = () => {
    if (ad?.id) {
      fetch('/api/ads/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: ad.id, type: 'click' }),
      }).catch(() => {});
    }
  };

  // If 3rd party ad code is enabled for this slot, render it cleanly
  if (loaded && thirdParty?.enabled && thirdParty.code?.trim()) {
    return (
      <div
        className={`w-full overflow-hidden transition-all ${hideOnMobile ? 'hidden md:block' : ''} ${className}`}
        data-ad-placement={position}
        data-ad-third-party="true"
      >
        <div
          className="w-full flex justify-center"
          dangerouslySetInnerHTML={{ __html: thirdParty.code }}
        />
      </div>
    );
  }

  // If no active ad exists (or still loading), render fallback (e.g. side news list) or collapse cleanly
  if (!loaded || !ad) {
    return fallback ? <>{fallback}</> : null;
  }

  const desktopImage = ad.desktopImageUrl || ad.imageUrl;
  const mobileImage = ad.mobileImageUrl || desktopImage;

  const isTall = variant === 'tall';
  const isSide =
    isTall ||
    variant === 'side' ||
    (variant !== 'banner' &&
      (position === 'homepage_sidebar' ||
        position === 'category_sidebar' ||
        position === 'article_sidebar' ||
        position === 'home-page-featured-left' ||
        position === 'article-sidebar' ||
        position.startsWith('category-left-') ||
        position === 'Sidebar'));

  return (
    <div
      ref={containerRef}
      className={`w-full overflow-hidden transition-all ${isSide ? 'h-full flex' : ''} ${
        hideOnMobile ? 'hidden md:block' : ''
      } ${className}`}
      data-ad-placement={position}
      data-ad-id={ad.id}
    >
      <a
        href={ad.destinationUrl}
        target={ad.targetBlank !== false ? '_blank' : '_self'}
        rel="noopener noreferrer sponsored"
        onClick={handleClick}
        className={`block group relative overflow-hidden rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-all duration-300 bg-white ${
          isSide ? 'w-full h-full flex items-center justify-center bg-slate-50' : 'w-full'
        }`}
      >
        <picture className={`block w-full ${isSide ? 'h-full' : ''}`}>
          {ad.mobileImageUrl && (
            <source media="(max-width: 767px)" srcSet={mobileImage} />
          )}
          <img
            src={desktopImage}
            alt={ad.title || 'Advertisement'}
            className={
              isTall
                ? 'w-full h-full min-h-[380px] object-cover transition-transform duration-300 group-hover:scale-[1.01]'
                : isSide
                ? 'w-full h-full min-h-[260px] max-h-[520px] object-cover transition-transform duration-300 group-hover:scale-[1.01]'
                : 'w-full h-auto max-h-[260px] mx-auto object-cover transition-transform duration-300 group-hover:scale-[1.006]'
            }
            loading="lazy"
          />
        </picture>
      </a>
    </div>
  );
}
