import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyPassword, createSessionToken, SESSION_COOKIE_NAME } from '@/lib/auth';
import { getEffectivePermissions } from '@/lib/permissions';

export async function POST(req: NextRequest) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Malformed JSON payload in request' }, { status: 400 });
  }

  try {
    const identifier = (body?.username || body?.email || '').toLowerCase().trim();
    const password = body?.password || '';

    if (!identifier || !password) {
      return NextResponse.json(
        { error: 'Username/Email and password are required' },
        { status: 400 }
      );
    }

    // Look up user in database by email, username, or default domain alias
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: identifier },
          { name: identifier },
          { email: `${identifier}@ridhali.mv` },
        ],
      },
    });

    if (!user || !user.isActive || user.accountStatus !== 'ACTIVE') {
      return NextResponse.json(
        { error: 'Invalid username/email or password' },
        { status: 401 }
      );
    }

    const isValidPassword = await verifyPassword(password, user.passwordHash);
    if (!isValidPassword) {
      return NextResponse.json(
        { error: 'Invalid username/email or password' },
        { status: 401 }
      );
    }

    // Update last login timestamp
    try {
      await prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      });
    } catch (updateErr) {
      console.warn('Could not update lastLoginAt:', updateErr);
    }

    const permissions = getEffectivePermissions(user.role, user.granularPermissions);
    const token = await createSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      sessionVersion: user.sessionVersion,
      permissions,
    });

    const redirectUrl =
      user.role === 'SUPER_ADMIN' ||
      user.role === 'ADMIN' ||
      permissions.includes('view_dashboard')
        ? '/dashboard'
        : '/editor';

    // Record login audit event
    try {
      await prisma.auditLog.create({
        data: {
          userId: user.id,
          action: 'USER_LOGIN',
          entity: 'User',
          entityId: user.id,
          details: `User ${user.name} (${user.email}) signed in with role ${user.role}.`,
        },
      });
    } catch {
      // Audit log non-blocking
    }

    const response = NextResponse.json({
      success: true,
      redirectUrl,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        nameDv: user.nameDv,
        role: user.role,
        permissions,
      },
    });

    const isProduction = process.env.NODE_ENV === 'production';
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * parseInt(process.env.SESSION_EXPIRY_DAYS || '7', 10),
      domain: process.env.COOKIE_DOMAIN || undefined,
    });

    return response;
  } catch (err: unknown) {
    // Log server-side diagnostic without exposing credentials or internal traces to the client
    console.error('Authentication request error:', err instanceof Error ? err.message : 'Unknown error');
    return NextResponse.json(
      { error: 'Authentication service temporarily unavailable. Please verify database connection.' },
      { status: 503 }
    );
  }
}
