'use client';

import { useEffect } from 'react';

declare global {
  interface Window {
    twttr?: { widgets?: { load?: (el?: HTMLElement | null) => void } };
    FB?: { XFBML?: { parse?: (el?: HTMLElement | null) => void } };
    instgrm?: { Embeds?: { process?: () => void } };
  }
}

function loadScriptOnce(id: string, src: string, onLoad?: () => void) {
  const existing = document.getElementById(id) as HTMLScriptElement | null;
  if (existing) {
    if (onLoad) onLoad();
    return;
  }
  const script = document.createElement('script');
  script.id = id;
  script.src = src;
  script.async = true;
  script.defer = true;
  script.crossOrigin = 'anonymous';
  if (onLoad) {
    script.onload = onLoad;
  }
  document.body.appendChild(script);
}

/**
 * Hydrates official Facebook, X/Twitter, Instagram, and TikTok embeds
 * rendered inside article HTML, and upgrades any legacy broken iframe embeds.
 */
export function SocialEmbedHydrator({ html }: { html: string }) {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Upgrade any legacy raw-iframe social embeds to official SDK markup
    const containers = document.querySelectorAll<HTMLElement>('.ridhali-social-embed');
    containers.forEach((box) => {
      const iframe = box.querySelector('iframe');
      if (!iframe) return;
      const platform = (box.dataset.platform || '').toLowerCase();
      const fallbackLink = box.querySelector<HTMLAnchorElement>('a.ridhali-social-fallback');
      const targetUrl = box.dataset.url || fallbackLink?.href || '';
      if (!targetUrl) return;

      if (platform === 'twitter') {
        const normalizedX = targetUrl.replace(/^https?:\/\/(www\.)?x\.com/i, 'https://twitter.com');
        box.innerHTML = `<blockquote class="twitter-tweet" data-dnt="true"><a href="${normalizedX}">${targetUrl}</a></blockquote>`;
      } else if (platform === 'facebook') {
        const isVideo = /\/(videos|reel|watch)\b|fb\.watch/i.test(targetUrl);
        box.innerHTML = `<div class="${isVideo ? 'fb-video' : 'fb-post'}" data-href="${targetUrl}" data-width="500" data-show-text="true"></div><a href="${targetUrl}" target="_blank" rel="noopener noreferrer" class="ridhali-social-fallback">View post on Facebook</a>`;
      } else if (platform === 'instagram') {
        const cleanIg = targetUrl.split('?')[0].replace(/\/?$/, '/');
        box.innerHTML = `<blockquote class="instagram-media" data-instgrm-captioned data-instgrm-permalink="${cleanIg}" data-instgrm-version="14" style="max-width:540px;min-width:280px;width:100%;margin:0 auto;"><a href="${cleanIg}" target="_blank" rel="noopener noreferrer" class="ridhali-social-fallback">View post on Instagram</a></blockquote>`;
      }
    });

    // 1. X / Twitter
    if (document.querySelector('.twitter-tweet')) {
      loadScriptOnce('ridhali-twitter-wjs', 'https://platform.twitter.com/widgets.js', () => {
        window.twttr?.widgets?.load?.();
      });
      window.twttr?.widgets?.load?.();
    }

    // 2. Facebook
    if (document.querySelector('.fb-post, .fb-video')) {
      if (!document.getElementById('fb-root')) {
        const fbRoot = document.createElement('div');
        fbRoot.id = 'fb-root';
        document.body.prepend(fbRoot);
      }
      loadScriptOnce(
        'ridhali-facebook-jssdk',
        'https://connect.facebook.net/en_US/sdk.js#xfbml=1&version=v19.0',
        () => {
          window.FB?.XFBML?.parse?.();
        }
      );
      window.FB?.XFBML?.parse?.();
    }

    // 3. Instagram
    if (document.querySelector('.instagram-media')) {
      loadScriptOnce('ridhali-instagram-embed', 'https://www.instagram.com/embed.js', () => {
        window.instgrm?.Embeds?.process?.();
      });
      window.instgrm?.Embeds?.process?.();
    }

    // 4. TikTok
    if (document.querySelector('.tiktok-embed')) {
      const existing = document.getElementById('ridhali-tiktok-embed');
      if (existing) existing.remove();
      loadScriptOnce('ridhali-tiktok-embed', 'https://www.tiktok.com/embed.js');
    }
  }, [html]);

  return null;
}
