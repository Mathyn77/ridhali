import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import bcrypt from 'bcryptjs';
import { prisma } from './prisma';
import { Permission, hasPermission, ALL_PERMISSIONS } from './permissions';
import { getMasterAdminCredentials } from './admin-store';

const SECRET_KEY = process.env.JWT_SECRET || 'ridhali-cms-secure-jwt-signing-secret-key-2026-v1';
const encodedKey = new TextEncoder().encode(SECRET_KEY);

export const SESSION_COOKIE_NAME = 'ridhali_session';

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: string;
  sessionVersion?: number;
  permissions: Permission[];
  exp?: number;
}

/**
 * Hash a plain-text password using bcrypt (work factor 12).
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

/**
 * Verify a plain-text password against a hashed password.
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * Create a signed JWT session token.
 */
export async function createSessionToken(payload: Omit<SessionPayload, 'exp'>): Promise<string> {
  const expiryDays = parseInt(process.env.SESSION_EXPIRY_DAYS || '7', 10);
  const expiry = `${expiryDays}d`;

  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(expiry)
    .sign(encodedKey);
}

/**
 * Verify a signed JWT session token.
 */
export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, encodedKey, {
      algorithms: ['HS256'],
    });
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

/**
 * Retrieve the currently authenticated user from the database.
 * Falls back to master admin profile if session is SUPER_ADMIN and database is offline/empty.
 */
export async function getCurrentUser() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    const payload = await verifySessionToken(token);
    if (!payload?.userId) return null;

    let user = null;
    try {
      user = await prisma.user.findUnique({
        where: { id: payload.userId },
        select: {
          id: true,
          email: true,
          name: true,
          nameDv: true,
          role: true,
          granularPermissions: true,
          bio: true,
          bioDv: true,
          avatarUrl: true,
          phone: true,
          accountStatus: true,
          assignedLanguage: true,
          sessionVersion: true,
          lastLoginAt: true,
          isActive: true,
          mustChangePassword: true,
          createdAt: true,
          updatedAt: true,
        },
      });
    } catch {
      // Database query failed (e.g. database offline or starting up)
    }

    if (user && user.isActive && user.accountStatus === 'ACTIVE') {
      if (payload.sessionVersion === undefined || payload.sessionVersion === user.sessionVersion) {
        return user;
      }
    }

    // Master Super Admin Fallback:
    // If the authenticated session has role 'SUPER_ADMIN', resolve the real DB admin record first
    // so foreign-key writes (audit logs, media, posts) always reference an existing User ID.
    if (payload.role === 'SUPER_ADMIN') {
      try {
        const dbAdmin = await prisma.user.findFirst({
          where: { role: 'SUPER_ADMIN', isActive: true },
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            email: true,
            name: true,
            nameDv: true,
            role: true,
            granularPermissions: true,
            bio: true,
            bioDv: true,
            avatarUrl: true,
            phone: true,
            accountStatus: true,
            assignedLanguage: true,
            sessionVersion: true,
            lastLoginAt: true,
            isActive: true,
            mustChangePassword: true,
            createdAt: true,
            updatedAt: true,
          },
        });
        if (dbAdmin) {
          return dbAdmin;
        }
        // Auto-create the Super Admin row in a fresh database so all foreign-key writes succeed
        const fallbackHash = await hashPassword('ridhali#36');
        const createdAdmin = await prisma.user.upsert({
          where: { email: (payload.email || 'ridhali@ridhali.mv').toLowerCase() },
          update: { role: 'SUPER_ADMIN', isActive: true, accountStatus: 'ACTIVE' },
          create: {
            email: (payload.email || 'ridhali@ridhali.mv').toLowerCase(),
            name: payload.name || 'ridhali',
            nameDv: 'ރިދަލި އެޑްމިން',
            passwordHash: fallbackHash,
            role: 'SUPER_ADMIN',
            granularPermissions: '[]',
            accountStatus: 'ACTIVE',
            assignedLanguage: 'both',
            isActive: true,
            mustChangePassword: false,
            sessionVersion: 1,
          },
          select: {
            id: true,
            email: true,
            name: true,
            nameDv: true,
            role: true,
            granularPermissions: true,
            bio: true,
            bioDv: true,
            avatarUrl: true,
            phone: true,
            accountStatus: true,
            assignedLanguage: true,
            sessionVersion: true,
            lastLoginAt: true,
            isActive: true,
            mustChangePassword: true,
            createdAt: true,
            updatedAt: true,
          },
        });
        return createdAdmin;
      } catch {
        // Database query failed (e.g. database offline or starting up)
      }

      const master = getMasterAdminCredentials();
      return {
        id: payload.userId || 'super-admin-master',
        email: payload.email || master.email,
        name: payload.name || master.username,
        nameDv: 'ރިދަލި އެޑްމިން',
        role: 'SUPER_ADMIN',
        granularPermissions: JSON.stringify(ALL_PERMISSIONS.map((p) => p.key)),
        bio: 'Ridhali System Administrator',
        bioDv: 'ސިސްޓަމް އެޑްމިނިސްޓްރޭޓަރ',
        avatarUrl: null,
        phone: null,
        accountStatus: 'ACTIVE',
        assignedLanguage: 'both',
        sessionVersion: 1,
        lastLoginAt: new Date(),
        isActive: true,
        mustChangePassword: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Enforce required permission for route handlers.
 */
export async function requirePermission(permission: Permission) {
  const user = await getCurrentUser();
  if (!user) {
    return { authorized: false as const, status: 401, error: 'Authentication required' };
  }
  if (!hasPermission(user, permission)) {
    return {
      authorized: false as const,
      status: 403,
      error: `Missing required permission: ${permission}`,
    };
  }
  return { authorized: true as const, user };
}
