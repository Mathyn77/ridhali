import { NextResponse, type NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

const SECRET_KEY = process.env.JWT_SECRET || 'ridhali-cms-secure-jwt-signing-secret-key-2026-v1';
const encodedKey = new TextEncoder().encode(SECRET_KEY);
const SESSION_COOKIE_NAME = 'ridhali_session';

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  // Skip Next.js internal requests, API calls, and static files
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

  const role = sessionPayload?.role || '';
  const permissions = sessionPayload?.permissions || [];
  const isAdmin =
    role === 'SUPER_ADMIN' ||
    role === 'ADMIN' ||
    permissions.includes('view_dashboard') ||
    permissions.includes('manage_settings') ||
    permissions.includes('manage_users');

  // 1. Redirect legacy /admin routes to /dashboard
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    const dashboardSubPath = pathname.replace(/^\/admin/, '/dashboard');
    return NextResponse.redirect(new URL(`${dashboardSubPath}${search}`, req.url));
  }

  // 2. Redirect legacy /portal routes
  if (pathname === '/portal' || pathname.startsWith('/portal/')) {
    if (!sessionPayload) {
      return NextResponse.redirect(new URL('/login', req.url));
    }
    return NextResponse.redirect(new URL(isAdmin ? '/dashboard' : '/editor', req.url));
  }

  // 3. Shared Login Page (/login)
  if (pathname === '/login') {
    if (sessionPayload) {
      // User is already logged in, route to appropriate dashboard
      const target = isAdmin ? '/dashboard' : (role === 'EDITOR' || role === 'AUTHOR') ? '/editor' : '/';
      return NextResponse.redirect(new URL(target, req.url));
    }
    return NextResponse.next();
  }

  // 4. Protected Admin Dashboard (/dashboard)
  if (pathname.startsWith('/dashboard')) {
    if (!sessionPayload) {
      return NextResponse.redirect(
        new URL(`/login?redirect=${encodeURIComponent(pathname + search)}`, req.url)
      );
    }
    if (!isAdmin) {
      return NextResponse.redirect(new URL('/editor?notice=restricted', req.url));
    }
    return NextResponse.next();
  }

  // 5. Visual Page Builder (/builder)
  if (pathname.startsWith('/builder')) {
    if (!sessionPayload) {
      return NextResponse.redirect(
        new URL(`/login?redirect=${encodeURIComponent(pathname + search)}`, req.url)
      );
    }
    if (!isAdmin && !permissions.includes('manage_builder')) {
      return NextResponse.redirect(new URL('/editor?notice=restricted', req.url));
    }
    return NextResponse.next();
  }

  // 6. Editorial Area (/editor)
  if (pathname.startsWith('/editor')) {
    if (!sessionPayload) {
      return NextResponse.redirect(
        new URL(`/login?redirect=${encodeURIComponent(pathname + search)}`, req.url)
      );
    }
    return NextResponse.next();
  }

  // 7. System Setup (/setup)
  if (pathname.startsWith('/setup')) {
    return NextResponse.next();
  }

  // 8. Public Website (/, /article/*, /category/*, /page/*, etc.)
  // Public visitors can freely access all public content without authentication
  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|Faruma.otf|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff|woff2)$).*)',
  ],
};
