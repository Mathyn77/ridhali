import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyPassword, hashPassword, createSessionToken, SESSION_COOKIE_NAME } from '@/lib/auth';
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
    let user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: identifier },
          { name: identifier },
          { email: `${identifier}@ridhali.mv` },
        ],
      },
    });

    // Auto-bootstrap initial Super Admin if database is empty
    if (!user) {
      const targetUser = (process.env.INITIAL_ADMIN_USERNAME || 'ridhali').toLowerCase().trim();
      const targetPass = process.env.INITIAL_ADMIN_PASSWORD || 'ridhali#36';

      try {
        const userCount = await prisma.user.count();
        if (userCount === 0 && (identifier === targetUser || identifier === `${targetUser}@ridhali.mv`)) {
          if (password === targetPass) {
            const passwordHash = await hashPassword(targetPass);
            user = await prisma.user.create({
              data: {
                name: targetUser,
                nameDv: 'ރިދަލި އެޑްމިން',
                email: `${targetUser}@ridhali.mv`,
                passwordHash,
                role: 'SUPER_ADMIN',
                granularPermissions: JSON.stringify([
                  'view_dashboard',
                  'manage_users',
                  'manage_roles',
                  'manage_settings',
                  'manage_seo',
                  'manage_appearance',
                  'view_audit_logs',
                  'view_pages',
                  'create_page',
                  'edit_own_page',
                  'edit_any_page',
                  'publish_page',
                  'delete_page',
                  'view_posts',
                  'create_post',
                  'edit_own_post',
                  'edit_any_post',
                  'submit_for_review',
                  'review_content',
                  'publish_post',
                  'delete_post',
                  'manage_categories',
                  'edit_english_content',
                  'edit_dhivehi_content',
                  'view_media',
                  'upload_media',
                  'edit_media',
                  'delete_media',
                  'manage_media',
                  'download_private_media',
                  'manage_menus',
                  'manage_reusable_sections',
                  'use_page_builder',
                  'manage_translations',
                  'edit_post',
                  'view_analytics',
                  'moderate_comments',
                ]),
                accountStatus: 'ACTIVE',
                assignedLanguage: 'both',
                isActive: true,
                mustChangePassword: false,
              },
            });
            console.log(`[AUTH] Auto-bootstrapped Super Admin "${targetUser}" on first login.`);
          }
        }
      } catch (err) {
        console.warn('[AUTH] Error during user auto-bootstrap check:', err);
      }
    }

    if (!user || !user.isActive || user.accountStatus !== 'ACTIVE') {
      return NextResponse.json({ error: 'Invalid username/email or password' }, { status: 401 });
    }

    let isValid = await verifyPassword(password, user.passwordHash);

    // Emergency password reset hook for Super Admin if RESET_ADMIN_PASSWORD=true
    if (!isValid && process.env.RESET_ADMIN_PASSWORD === 'true' && user.role === 'SUPER_ADMIN') {
      const targetPass = process.env.INITIAL_ADMIN_PASSWORD || 'ridhali#36';
      if (password === targetPass) {
        const newHash = await hashPassword(targetPass);
        await prisma.user.update({
          where: { id: user.id },
          data: { passwordHash: newHash, accountStatus: 'ACTIVE', isActive: true },
        });
        isValid = true;
        console.log(`[AUTH] RESET_ADMIN_PASSWORD trigger updated password for "${user.name}".`);
      }
    }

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

    try {
      await prisma.auditLog.create({
        data: {
          userId: user.id,
          action: 'USER_LOGIN',
          entity: 'User',
          entityId: user.id,
          details: `User ${user.name} (${user.email}) with role ${user.role} signed in. Redirected to ${redirectUrl}.`,
        },
      });
    } catch {
      // audit log failure should not block login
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
    if (
      errorMsg.includes("Can't reach database server") ||
      errorMsg.includes('PrismaClientInitializationError') ||
      errorMsg.includes('Environment variable not found: DATABASE_URL')
    ) {
      return NextResponse.json(
        { error: 'Database connection error: Unable to reach database server. Please check DATABASE_URL.' },
        { status: 503 }
      );
    }
    if (
      errorMsg.includes('no such table') ||
      errorMsg.includes('relation') ||
      errorMsg.includes('does not exist')
    ) {
      return NextResponse.json(
        { error: 'Database schema not initialized. Please run "npx prisma db push".' },
        { status: 500 }
      );
    }
    return NextResponse.json(
      { error: 'Authentication failed. Please verify credentials or database connection.' },
      { status: 500 }
    );
  }
}
