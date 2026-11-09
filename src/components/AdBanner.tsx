'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useApp } from '@/components/AppProvider';

export interface AdItem {
  id: string;
  title: string;
  advertiser?: string;
  imageUrl: string;
  destinationUrl: string;
  position: string;
  targetBlank?: boolean;
}

interface AdBannerProps {
  position: 'Homepage Banner' | 'Top Banner' | 'Sidebar' | 'Footer' | 'Article Content';
  className?: string;
}

export function AdBanner({ position, className = '' }: AdBannerProps) {
  const { isDv } = useApp();
  const [ad, setAd] = useState<AdItem | null>(null);
  const [loaded, setLoaded] = useState<boolean>(false);
  const impressionTracked = useRef<boolean>(false);

  useEffect(() => {
    let isMounted = true;
    async function fetchAd() {
      try {
        const res = await fetch(`/api/ads?publicOnly=true&position=${encodeURIComponent(position)}`);
        if (!res.ok) return;
        const data = await res.json();
        if (isMounted && data.ads && data.ads.length > 0) {
          // If multiple ads exist for this position, pick one (e.g. random or first)
          const selected = data.ads[Math.floor(Math.random() * data.ads.length)];
          setAd(selected);

          // Track genuine impression once per ad view
          if (!impressionTracked.current && selected.id) {
            impressionTracked.current = true;
            fetch('/api/ads/track', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ id: selected.id, type: 'impression' }),
            }).catch(() => {});
          }
        }
      } catch (err) {
        // Silently fail if network or no ads
      } finally {
        if (isMounted) setLoaded(true);
      }
    }

    fetchAd();
    return () => {
      isMounted = false;
    };
  }, [position]);

  const handleClick = () => {
    if (ad?.id) {
      fetch('/api/ads/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: ad.id, type: 'click' }),
      }).catch(() => {});
    }
  };

  if (!loaded || !ad) {
    return null; // Do not render empty or broken layout if no active ad exists
  }

  return (
    <div className={`w-full overflow-hidden transition-all ${className}`}>
      <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1 px-1 font-mono uppercase tracking-widest">
        <span>{isDv ? 'އިޝްތިހާރު' : 'Advertisement'}</span>
        {ad.advertiser && <span>{ad.advertiser}</span>}
      </div>
      <a
        href={ad.destinationUrl}
        target={ad.targetBlank !== false ? '_blank' : '_self'}
        rel="noopener noreferrer"
        onClick={handleClick}
        className="block group relative overflow-hidden rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-all duration-300"
      >
        <img
          src={ad.imageUrl}
          alt={ad.title || 'Advertisement'}
          className="w-full h-auto object-cover max-h-[300px] group-hover:scale-[1.01] transition-transform duration-300"
          loading="lazy"
        />
      </a>
    </div>
  );
}

