import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyPassword, createSessionToken, SESSION_COOKIE_NAME } from '@/lib/auth';
import { getEffectivePermissions } from '@/lib/permissions';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const identifier = (body.username || body.email || '').toLowerCase().trim();
    const password = body.password || '';

    if (!identifier || !password) {
      return NextResponse.json({ error: 'Username/Email and password are required' }, { status: 400 });
    }

    // Look up by email or username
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
      return NextResponse.json({ error: 'Invalid username/email or password' }, { status: 401 });
    }

    const isValid = await verifyPassword(password, user.passwordHash);
    if (!isValid) {
      return NextResponse.json({ error: 'Invalid username/email or password' }, { status: 401 });
    }

    // Update lastLoginAt
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const permissions = getEffectivePermissions(user.role, user.granularPermissions);
    const token = await createSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      sessionVersion: user.sessionVersion,
      permissions,
    });

    // Server-enforced role routing for Super Admins, Admins, and Content Editors
    let redirectUrl = '/editor';
    if (
      user.role === 'SUPER_ADMIN' ||
      user.role === 'ADMIN' ||
      permissions.includes('manage_users') ||
      permissions.includes('manage_settings') ||
      permissions.includes('view_dashboard')
    ) {
      redirectUrl = '/dashboard';
    } else {
      redirectUrl = '/editor';
    }

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'USER_LOGIN',
        entity: 'User',
        entityId: user.id,
        details: `User ${user.name} (${user.email}) with role ${user.role} signed in. Redirected to ${redirectUrl}.`,
      },
    });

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

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
      domain: process.env.COOKIE_DOMAIN || undefined,
    });

    return response;
  } catch (err: unknown) {
    console.error('Login error:', err);
    const errorMsg = err instanceof Error ? err.message : '';
    if (errorMsg.includes("Can't reach database server") || errorMsg.includes('PrismaClientInitializationError')) {
      return NextResponse.json(
        { error: 'Database connection error: Unable to reach PostgreSQL server. Please check DATABASE_URL in .env.' },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: 'Authentication failed' }, { status: 500 });
  }
}

