import { NextRequest, NextResponse } from 'next/server';

function escapeAttr(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function stripScripts(html: string): string {
  return html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '').trim();
}

async function resolveRedirects(url: string): Promise<string> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, {
      method: 'HEAD',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; RidhaliBot/1.0)',
      },
    });
    clearTimeout(timer);
    if (res.url && /^https?:\/\//i.test(res.url)) {
      return res.url;
    }
  } catch {
    // Ignore redirect resolution errors and keep original URL
  }
  return url;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const rawUrl = String(body.url || '').trim();
    if (!/^https?:\/\//i.test(rawUrl)) {
      return NextResponse.json({ error: 'Please provide a valid http(s) URL' }, { status: 400 });
    }

    // Resolve shortened share links (e.g. fb.watch, facebook.com/share/p/..., vm.tiktok.com)
    const shouldResolve = /(?:fb\.watch|facebook\.com\/share|vm\.tiktok\.com|vt\.tiktok\.com|t\.co)/i.test(
      rawUrl
    );
    const finalUrl = shouldResolve ? await resolveRedirects(rawUrl) : rawUrl;
    const safeUrl = escapeAttr(finalUrl);

    // 1. X / Twitter
    if (/(?:twitter\.com|x\.com)/i.test(finalUrl)) {
      const normalizedX = finalUrl.replace(/^https?:\/\/(www\.)?x\.com/i, 'https://twitter.com');
      try {
        const oembedRes = await fetch(
          `https://publish.twitter.com/oembed?url=${encodeURIComponent(normalizedX)}&omit_script=true&dnt=true`,
          { next: { revalidate: 3600 } }
        );
        if (oembedRes.ok) {
          const data = await oembedRes.json();
          if (data?.html) {
            return NextResponse.json({
              platform: 'twitter',
              url: finalUrl,
              html: `<div class="ridhali-social-embed" data-platform="twitter" data-url="${safeUrl}" contenteditable="false">${stripScripts(data.html)}</div><p><br></p>`,
            });
          }
        }
      } catch {
        // Fallback to standard twitter-tweet blockquote
      }
      return NextResponse.json({
        platform: 'twitter',
        url: finalUrl,
        html: `<div class="ridhali-social-embed" data-platform="twitter" data-url="${safeUrl}" contenteditable="false"><blockquote class="twitter-tweet" data-dnt="true"><a href="${escapeAttr(normalizedX)}">${safeUrl}</a></blockquote></div><p><br></p>`,
      });
    }

    // 2. Facebook
    if (/(?:facebook\.com|fb\.watch|fb\.com)/i.test(finalUrl)) {
      const isVideo = /\/(videos|reel|watch)\b|fb\.watch/i.test(finalUrl);
      const fbClass = isVideo ? 'fb-video' : 'fb-post';
      return NextResponse.json({
        platform: 'facebook',
        url: finalUrl,
        html: `<div class="ridhali-social-embed" data-platform="facebook" data-url="${safeUrl}" contenteditable="false"><div class="${fbClass}" data-href="${safeUrl}" data-width="500" data-show-text="true"></div><a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="ridhali-social-fallback">View post on Facebook</a></div><p><br></p>`,
      });
    }

    // 3. Instagram
    if (/instagram\.com/i.test(finalUrl)) {
      const cleanIg = finalUrl.split('?')[0].replace(/\/?$/, '/');
      const safeIg = escapeAttr(cleanIg);
      return NextResponse.json({
        platform: 'instagram',
        url: cleanIg,
        html: `<div class="ridhali-social-embed" data-platform="instagram" data-url="${safeIg}" contenteditable="false"><blockquote class="instagram-media" data-instgrm-captioned data-instgrm-permalink="${safeIg}" data-instgrm-version="14" style="max-width:540px;min-width:280px;width:100%;margin:0 auto;"><a href="${safeIg}" target="_blank" rel="noopener noreferrer" class="ridhali-social-fallback">View post on Instagram</a></blockquote></div><p><br></p>`,
      });
    }

    // 4. TikTok
    if (/tiktok\.com/i.test(finalUrl)) {
      try {
        const oembedRes = await fetch(
          `https://www.tiktok.com/oembed?url=${encodeURIComponent(finalUrl)}`,
          { next: { revalidate: 3600 } }
        );
        if (oembedRes.ok) {
          const data = await oembedRes.json();
          if (data?.html) {
            return NextResponse.json({
              platform: 'tiktok',
              url: finalUrl,
              html: `<div class="ridhali-social-embed" data-platform="tiktok" data-url="${safeUrl}" contenteditable="false">${stripScripts(data.html)}</div><p><br></p>`,
            });
          }
        }
      } catch {
        // Fallback below
      }
      const match = finalUrl.match(/\/video\/(\d+)/i);
      const vidAttr = match?.[1] ? ` data-video-id="${match[1]}"` : '';
      return NextResponse.json({
        platform: 'tiktok',
        url: finalUrl,
        html: `<div class="ridhali-social-embed" data-platform="tiktok" data-url="${safeUrl}" contenteditable="false"><blockquote class="tiktok-embed" cite="${safeUrl}"${vidAttr} style="max-width:605px;min-width:280px;"><section><a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="ridhali-social-fallback">View video on TikTok</a></section></blockquote></div><p><br></p>`,
      });
    }

    return NextResponse.json(
      { error: 'Unsupported platform. Please use a Facebook, X/Twitter, Instagram, or TikTok link.' },
      { status: 400 }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to build embed' }, { status: 500 });
  }
}
