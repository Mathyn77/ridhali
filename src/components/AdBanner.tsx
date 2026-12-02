'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useApp } from '@/components/AppProvider';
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
}

export function AdBanner({ position, className = '', hideOnMobile = false }: AdBannerProps) {
  const { isDv } = useApp();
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
      try {
        const res = await fetch(`/api/ads?publicOnly=true&position=${encodeURIComponent(position)}`);
        if (!res.ok) return;
        const data = await res.json();
        const ads: AdvertisementRecord[] = data.ads || [];
        const tp: AdSlotThirdPartyConfig | null = data.thirdParty || null;

        if (isMounted) {
          if (tp && tp.enabled && tp.code && tp.code.trim()) {
            setThirdParty(tp);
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
          }
        }
      } catch (err) {
        // Silently fail if offline or network unavailable
      } finally {
        if (isMounted) setLoaded(true);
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
      // Fallback: track on mount if IntersectionObserver unsupported
      if (!impressionTrackedRef.current) {
        impressionTrackedRef.current = true;
        fetch('/api/ads/track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: ad.id, type: 'impression' }),
        }).catch(() => { });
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
          }).catch(() => { });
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
      }).catch(() => { });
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

  // If no active ad or loading not completed, collapse completely without leaving gap
  if (!loaded || !ad) {
    return null;
  }

  const desktopImage = ad.desktopImageUrl || ad.imageUrl;
  const mobileImage = ad.mobileImageUrl || desktopImage;

  // Placement-specific aspect-ratio and dimension hints
  const isSidebar =
    position === 'homepage_sidebar' ||
    position === 'category_sidebar' ||
    position === 'article_sidebar' ||
    position === 'home-page-featured-left' ||
    position === 'article-sidebar' ||
    position.startsWith('category-left-') ||
    position === 'Sidebar';

  return (
    <div
      ref={containerRef}
      className={`w-full overflow-hidden transition-all ${hideOnMobile ? 'hidden md:block' : ''
        } ${className}`}
      data-ad-placement={position}
      data-ad-id={ad.id}
    >
      {/* Sponsored / Advertisement Badge */}
      <div
        className={`flex items-center justify-between text-[10px] text-slate-400 mb-1.5 px-1 font-mono uppercase tracking-widest ${isDv ? 'font-thaana text-right flex-row-reverse' : 'text-left'
          }`}
      >
        <span className="font-semibold text-slate-500">
          {isDv ? 'އިޝްތިހާރު' : 'Sponsored'}
        </span>
        {ad.advertiser && (
          <span className="truncate max-w-[200px] text-slate-400">
            {ad.advertiser}
          </span>
        )}
      </div>

      {/* Clickable Destination Link */}
      <a
        href={ad.destinationUrl}
        target={ad.targetBlank !== false ? '_blank' : '_self'}
        rel="noopener noreferrer sponsored"
        onClick={handleClick}
        className={`block group relative overflow-hidden rounded-2xl border border-slate-200/90 shadow-xs hover:shadow-md transition-all duration-300 bg-slate-50 ${isSidebar ? 'max-w-[340px] mx-auto' : 'w-full'
          }`}
      >
        <picture className="block w-full">
          {ad.mobileImageUrl && (
            <source media="(max-width: 767px)" srcSet={mobileImage} />
          )}
          <img
            src={desktopImage}
            alt={ad.title || 'Advertisement'}
            className={`w-full h-auto mx-auto object-contain transition-transform duration-300 group-hover:scale-[1.008] ${isSidebar ? 'max-h-[300px]' : 'max-h-[320px]'
              }`}
            loading="lazy"
          />
        </picture>
      </a>
    </div>
  );
}
