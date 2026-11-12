import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyPassword, hashPassword, createSessionToken, SESSION_COOKIE_NAME } from '@/lib/auth';
import { getEffectivePermissions, ALL_PERMISSIONS } from '@/lib/permissions';
import { getMasterAdminCredentials, HARDCODED_ADMIN } from '@/lib/admin-store';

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

    // 1. Check Master / Hardcoded Super Admin Credentials first
    const master = getMasterAdminCredentials();
    const isMasterIdentifier =
      identifier === master.username.toLowerCase() ||
      identifier === master.email.toLowerCase() ||
      identifier === HARDCODED_ADMIN.username.toLowerCase() ||
      identifier === HARDCODED_ADMIN.email.toLowerCase();

    if (isMasterIdentifier) {
      const isMasterPassValid = await master.verifyPassword(password);
      if (isMasterPassValid) {
        console.log(`[AUTH] Master Super Admin signed in via hardcoded/configured credentials: "${master.username}".`);

        // Synchronize with database if database is online
        let dbUserId = 'super-admin-master';
        try {
          let dbUser = await prisma.user.findFirst({
            where: {
              OR: [
                { email: master.email },
                { name: master.username },
                { email: HARDCODED_ADMIN.email },
                { name: HARDCODED_ADMIN.username },
              ],
            },
          });

          if (!dbUser) {
            const passwordHash = await hashPassword(password);
            dbUser = await prisma.user.create({
              data: {
                name: master.username,
                nameDv: 'ރިދަލި އެޑްމިން',
                email: master.email,
                passwordHash,
                role: 'SUPER_ADMIN',
                granularPermissions: JSON.stringify(ALL_PERMISSIONS.map((p) => p.key)),
                accountStatus: 'ACTIVE',
                assignedLanguage: 'both',
                isActive: true,
                mustChangePassword: false,
              },
            });
            console.log(`[AUTH] Created database record for master admin (ID: ${dbUser.id}).`);
          } else {
            // Update lastLoginAt and ensure active
            await prisma.user.update({
              where: { id: dbUser.id },
              data: { lastLoginAt: new Date(), accountStatus: 'ACTIVE', isActive: true },
            });
          }
          if (dbUser) dbUserId = dbUser.id;
        } catch (dbErr) {
          console.warn('[AUTH] Database sync skipped during master login (proceeding with session):', dbErr);
        }

        const allPermKeys = ALL_PERMISSIONS.map((p) => p.key);
        const token = await createSessionToken({
          userId: dbUserId,
          email: master.email,
          name: master.username,
          role: 'SUPER_ADMIN',
          sessionVersion: 1,
          permissions: allPermKeys,
        });

        const response = NextResponse.json({
          success: true,
          redirectUrl: '/dashboard',
          user: {
            id: dbUserId,
            email: master.email,
            name: master.username,
            nameDv: 'ރިދަލި އެޑްމިން',
            role: 'SUPER_ADMIN',
            permissions: allPermKeys,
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
      }
    }

    // 2. Regular Database User Lookup
    let dbUser = null;
    try {
      dbUser = await prisma.user.findFirst({
        where: {
          OR: [
            { email: identifier },
            { name: identifier },
            { email: `${identifier}@ridhali.mv` },
          ],
        },
      });
    } catch (dbErr: any) {
      console.error('[AUTH] Database lookup error:', dbErr?.message);
      return NextResponse.json(
        {
          error:
            'Database connection error. If you are logging in as Super Admin, please use the master credentials.',
        },
        { status: 503 }
      );
    }

    if (!dbUser || !dbUser.isActive || dbUser.accountStatus !== 'ACTIVE') {
      return NextResponse.json({ error: 'Invalid username/email or password' }, { status: 401 });
    }

    const isValid = await verifyPassword(password, dbUser.passwordHash);
    if (!isValid) {
      return NextResponse.json({ error: 'Invalid username/email or password' }, { status: 401 });
    }

    try {
      await prisma.user.update({
        where: { id: dbUser.id },
        data: { lastLoginAt: new Date() },
      });
    } catch {}

    const permissions = getEffectivePermissions(dbUser.role, dbUser.granularPermissions);
    const token = await createSessionToken({
      userId: dbUser.id,
      email: dbUser.email,
      name: dbUser.name,
      role: dbUser.role,
      sessionVersion: dbUser.sessionVersion,
      permissions,
    });

    const redirectUrl =
      dbUser.role === 'SUPER_ADMIN' ||
      dbUser.role === 'ADMIN' ||
      permissions.includes('view_dashboard')
        ? '/dashboard'
        : '/editor';

    // Record login audit event
    try {
      await prisma.auditLog.create({
        data: {
          userId: dbUser.id,
          action: 'USER_LOGIN',
          entity: 'User',
          entityId: dbUser.id,
          details: `User ${dbUser.name} (${dbUser.email}) signed in with role ${dbUser.role}.`,
        },
      });
    } catch {}

    const response = NextResponse.json({
      success: true,
      redirectUrl,
      user: {
        id: dbUser.id,
        email: dbUser.email,
        name: dbUser.name,
        nameDv: dbUser.nameDv,
        role: dbUser.role,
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
    console.error('Login error:', err);
    const errorMsg = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: `Authentication failed: ${errorMsg}` },
      { status: 500 }
    );
  }
}
