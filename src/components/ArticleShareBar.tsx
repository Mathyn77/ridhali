'use client';

import React, { useState } from 'react';
import { Check, Link2, Share2 } from 'lucide-react';

interface ArticleShareBarProps {
  title: string;
  slug: string;
  isDv: boolean;
}

export function ArticleShareBar({ title, slug, isDv }: ArticleShareBarProps) {
  const [copied, setCopied] = useState(false);

  const getShareUrl = () => {
    if (typeof window !== 'undefined') {
      return window.location.href;
    }
    return `https://ridhali.mv/article/${encodeURIComponent(slug)}`;
  };

  const handleCopyLink = async () => {
    const url = getShareUrl();
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleNativeShare = async () => {
    const url = getShareUrl();
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        // User cancelled or unsupported — fall back to copy
      }
    }
    handleCopyLink();
  };

  const openShareWindow = (platform: 'facebook' | 'x' | 'telegram' | 'whatsapp' | 'viber') => {
    const url = getShareUrl();
    const encodedUrl = encodeURIComponent(url);
    const encodedText = encodeURIComponent(`${title}\n${url}`);
    const encodedTitle = encodeURIComponent(title);

    let targetUrl = '';
    switch (platform) {
      case 'facebook':
        targetUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`;
        break;
      case 'x':
        targetUrl = `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}`;
        break;
      case 'telegram':
        targetUrl = `https://t.me/share/url?url=${encodedUrl}&text=${encodedTitle}`;
        break;
      case 'whatsapp':
        targetUrl = `https://wa.me/?text=${encodedText}`;
        break;
      case 'viber':
        targetUrl = `viber://forward?text=${encodedText}`;
        break;
    }

    if (platform === 'viber') {
      window.location.href = targetUrl;
    } else {
      window.open(targetUrl, '_blank', 'noopener,noreferrer,width=640,height=520');
    }
  };

  const iconBtnClass =
    'w-9 h-9 rounded-full bg-white border border-slate-200 text-slate-700 hover:bg-[var(--ridhali-comment-accent,#0284C7)] hover:text-white hover:border-[var(--ridhali-comment-accent,#0284C7)] transition flex items-center justify-center cursor-pointer shrink-0';

  return (
    <div className="pt-4 border-t border-slate-100 flex justify-center sm:justify-start">
      <div
        dir={isDv ? 'rtl' : 'ltr'}
        className="inline-flex flex-wrap items-center justify-center gap-2 px-3 py-1.5 rounded-full bg-slate-50 border border-slate-200/90 shadow-2xs"
      >
        {/* Primary Share Pill Button */}
        <button
          type="button"
          onClick={handleNativeShare}
          className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[var(--ridhali-comment-accent,#0284C7)] hover:brightness-110 text-white font-bold text-xs transition cursor-pointer shadow-xs ${
            isDv ? 'font-thaana text-sm' : ''
          }`}
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>{isDv ? 'ޝެއަރކުރައްވާ' : 'Share'}</span>
        </button>

        <span className="h-5 w-px bg-slate-200 hidden sm:inline-block" aria-hidden="true" />

        {/* WhatsApp */}
        <button
          type="button"
          onClick={() => openShareWindow('whatsapp')}
          className={iconBtnClass}
          title="WhatsApp"
          aria-label="Share on WhatsApp"
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
            <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.49 0 .15 5.34.15 11.91c0 2.1.55 4.15 1.59 5.95L0 24l6.31-1.65a11.88 11.88 0 0 0 5.75 1.47h.01c6.57 0 11.91-5.34 11.91-11.91 0-3.18-1.24-6.17-3.46-8.43Zm-8.46 18.33h-.01a9.89 9.89 0 0 1-5.04-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.88 9.88 0 0 1-1.52-5.27c0-5.46 4.44-9.9 9.91-9.9 2.65 0 5.13 1.03 7 2.9a9.83 9.83 0 0 1 2.9 7c0 5.46-4.44 9.9-9.9 9.9Zm5.43-7.42c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z" />
          </svg>
        </button>

        {/* Viber */}
        <button
          type="button"
          onClick={() => openShareWindow('viber')}
          className={iconBtnClass}
          title="Viber"
          aria-label="Share on Viber"
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
            <path d="M11.4 0C5.53 0 1.5 3.68 1.5 9.48c0 2.9 1.18 5.45 3.17 7.18v3.68c0 .57.64.9 1.11.57l3.27-2.26c.75.15 1.54.23 2.35.23 5.87 0 9.9-3.68 9.9-9.4C21.3 3.68 17.27 0 11.4 0Zm4.97 13.73c-.22.63-1.27 1.2-1.76 1.27-.45.07-1.03.1-1.66-.1-.38-.12-.88-.28-1.51-.55-2.66-1.15-4.39-3.83-4.52-4.01-.13-.18-1.08-1.44-1.08-2.75 0-1.31.68-1.95.92-2.22.24-.27.53-.34.7-.34h.5c.16 0 .38-.06.6.46.22.53.75 1.84.82 1.98.07.14.11.3.02.48-.09.18-.13.3-.27.46-.13.16-.28.35-.4.47-.13.13-.27.28-.12.55.16.27.69 1.14 1.49 1.85 1.02.91 1.88 1.2 2.15 1.33.27.13.42.11.58-.07.16-.18.67-.78.85-1.05.18-.27.36-.22.6-.13.24.09 1.55.73 1.81.86.27.13.45.2.51.31.07.11.07.64-.15 1.26Z" />
          </svg>
        </button>

        {/* Facebook */}
        <button
          type="button"
          onClick={() => openShareWindow('facebook')}
          className={iconBtnClass}
          title="Facebook"
          aria-label="Share on Facebook"
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
            <path d="M13.5 22v-8.2h2.75l.41-3.2H13.5V8.55c0-.93.26-1.56 1.59-1.56h1.7V4.13A22.8 22.8 0 0 0 14.32 4c-2.45 0-4.12 1.49-4.12 4.24v2.36H7.44v3.2h2.76V22h3.3Z" />
          </svg>
        </button>

        {/* Telegram */}
        <button
          type="button"
          onClick={() => openShareWindow('telegram')}
          className={iconBtnClass}
          title="Telegram"
          aria-label="Share on Telegram"
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
            <path d="M21.9 3.6a1.2 1.2 0 0 0-1.26-.18L2.6 10.67a1.1 1.1 0 0 0 .06 2.06l4.42 1.46 1.7 5.33a1.05 1.05 0 0 0 1.75.43l2.44-2.36 4.46 3.28a1.2 1.2 0 0 0 1.88-.71l3.02-15.2a1.2 1.2 0 0 0-.43-1.36ZM9.56 14.6l8.48-7.45-6.66 8.69-.34 2.84-1.48-4.08Z" />
          </svg>
        </button>

        {/* X (Twitter) */}
        <button
          type="button"
          onClick={() => openShareWindow('x')}
          className={iconBtnClass}
          title="X"
          aria-label="Share on X"
        >
          <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
          </svg>
        </button>

        <span className="h-5 w-px bg-slate-200 hidden sm:inline-block" aria-hidden="true" />

        {/* Copy Link */}
        <button
          type="button"
          onClick={handleCopyLink}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-xs font-bold transition cursor-pointer ${
            copied
              ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
              : 'bg-white border-slate-200 text-slate-700 hover:border-[var(--ridhali-comment-accent,#0284C7)] hover:text-[var(--ridhali-comment-accent,#0284C7)]'
          } ${isDv ? 'font-thaana text-sm' : ''}`}
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
          <span>
            {copied
              ? isDv
                ? 'ކޮޕީވެއްޖެ!'
                : 'Copied!'
              : isDv
              ? 'ލިންކު ކޮޕީ'
              : 'Copy Link'}
          </span>
        </button>
      </div>
    </div>
  );
}
