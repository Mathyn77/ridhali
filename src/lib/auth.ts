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

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createSessionToken(payload: Omit<SessionPayload, 'exp'>): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(encodedKey);
}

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
    // If the authenticated session has role 'SUPER_ADMIN', ensure full system access
    if (payload.role === 'SUPER_ADMIN') {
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
      };
    }

    return null;
  } catch {
    return null;
  }
}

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

