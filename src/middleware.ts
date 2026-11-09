import { NextResponse, type NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

const SECRET_KEY = process.env.JWT_SECRET || 'ridhali-cms-secure-jwt-signing-secret-key-2026-v1';
const encodedKey = new TextEncoder().encode(SECRET_KEY);
const SESSION_COOKIE_NAME = 'ridhali_session';

export async function middleware(req: NextRequest) {
  const host = req.headers.get('host') || '';
  const { pathname, search } = req.nextUrl;

  const publicPort = process.env.PUBLIC_PORT || '3636';
  const portalPort = process.env.PORTAL_PORT || '3635';

  const isPortalHost = host.includes(`:${portalPort}`) || host.startsWith('portal.');
  const isPublicHost = host.includes(`:${publicPort}`) || (!isPortalHost && !host.includes(`:${portalPort}`));

  const portalBase = process.env.PORTAL_URL || `http://${req.nextUrl.hostname}:${portalPort}`;

  // Skip Next.js internal requests and API calls
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  // Parse session token if present
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  let sessionPayload: { role?: string; permissions?: string[] } | null = null;
  if (token) {
    try {
      const { payload } = await jwtVerify(token, encodedKey, { algorithms: ['HS256'] });
      sessionPayload = payload as { role?: string; permissions?: string[] };
    } catch {
      sessionPayload = null;
    }
  }

  // 1. PUBLIC WEBSITE RULES (Port 3636 or public domain)
  if (isPublicHost && !isPortalHost) {
    // Private administrative & editorial routes are not served directly on the public domain/port.
    // Redirect any direct navigation attempts to the dedicated Portal on port 3635.
    const portalRoutes = ['/admin', '/editor', '/builder', '/login', '/setup'];
    const matchedPortalRoute = portalRoutes.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );

    if (matchedPortalRoute) {
      const targetUrl = new URL(`${pathname}${search}`, portalBase);
      return NextResponse.redirect(targetUrl);
    }

    return NextResponse.next();
  }

  // 2. PRIVATE MANAGEMENT PORTAL RULES (Port 3635 or portal domain)
  if (isPortalHost) {
    // Legacy /portal path redirect to /editor or /login
    if (pathname === '/portal' || pathname.startsWith('/portal/')) {
      if (!sessionPayload) {
        return NextResponse.redirect(new URL('/login', req.url));
      }
      return NextResponse.redirect(new URL('/editor', req.url));
    }

    // Portal root -> redirect to role dashboard or login
    if (pathname === '/') {
      if (!sessionPayload) {
        return NextResponse.redirect(new URL('/login', req.url));
      }
      if (sessionPayload.role === 'SUPER_ADMIN' || sessionPayload.role === 'ADMIN') {
        return NextResponse.redirect(new URL('/admin', req.url));
      }
      return NextResponse.redirect(new URL('/editor', req.url));
    }

    // Login page: if already logged in, route to appropriate dashboard
    if (pathname === '/login') {
      if (sessionPayload) {
        if (sessionPayload.role === 'SUPER_ADMIN' || sessionPayload.role === 'ADMIN') {
          return NextResponse.redirect(new URL('/admin', req.url));
        }
        return NextResponse.redirect(new URL('/editor', req.url));
      }
      return NextResponse.next();
    }

    // Admin-only areas: /admin, /builder, /setup
    if (
      pathname.startsWith('/admin') ||
      pathname.startsWith('/builder') ||
      pathname.startsWith('/setup')
    ) {
      if (!sessionPayload) {
        return NextResponse.redirect(new URL(`/login?redirect=${encodeURIComponent(pathname + search)}`, req.url));
      }
      const role = sessionPayload.role || '';
      if (role !== 'SUPER_ADMIN' && role !== 'ADMIN') {
        return NextResponse.redirect(new URL('/editor?notice=restricted', req.url));
      }
      return NextResponse.next();
    }

    // Editorial areas: /editor
    if (pathname.startsWith('/editor')) {
      if (!sessionPayload) {
        return NextResponse.redirect(new URL(`/login?redirect=${encodeURIComponent(pathname + search)}`, req.url));
      }
      return NextResponse.next();
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|Faruma.otf|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff|woff2)$).*)',
  ],
};

