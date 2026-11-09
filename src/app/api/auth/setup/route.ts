import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hashPassword, createSessionToken, SESSION_COOKIE_NAME } from '@/lib/auth';
import { getEffectivePermissions } from '@/lib/permissions';
import { seedInitialEditorialContent } from '@/lib/seed-data';
import { z } from 'zod';

const setupSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  nameDv: z.string().optional(),
  email: z.string().email('Valid email address is required'),
  password: z.string().min(8, 'Password must be at least 8 characters for security'),
  seedInitialContent: z.boolean().default(true),
});

export async function GET() {
  const userCount = await prisma.user.count();
  return NextResponse.json({
    initialized: userCount > 0,
    userCount,
  });
}

export async function POST(req: NextRequest) {
  try {
    const userCount = await prisma.user.count();
    if (userCount > 0) {
      return NextResponse.json(
        { error: 'System is already initialized. Only existing administrators can create additional accounts.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = setupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid input' },
        { status: 400 }
      );
    }

    const { name, nameDv, email, password, seedInitialContent } = parsed.data;
    const passwordHash = await hashPassword(password);
    const permissions = getEffectivePermissions('SUPER_ADMIN');

    const superAdmin = await prisma.user.create({
      data: {
        name,
        nameDv: nameDv || 'ސުޕަރ އެޑްމިނިސްޓްރޭޓަރ',
        email: email.toLowerCase().trim(),
        passwordHash,
        role: 'SUPER_ADMIN',
        granularPermissions: JSON.stringify(permissions),
        bio: 'Founding Super Administrator of Ridhali Online Media.',
        bioDv: 'ރިދަލި އޮންލައިން މީޑިއާގެ އިސް އެޑްމިނިސްޓްރޭޓަރ.',
        accountStatus: 'ACTIVE',
        sessionVersion: 1,
        lastLoginAt: new Date(),
        isActive: true,
      },
    });

    if (seedInitialContent) {
      await seedInitialEditorialContent(superAdmin.id);
    }

    await prisma.auditLog.create({
      data: {
        userId: superAdmin.id,
        action: 'SYSTEM_INITIAL_SETUP',
        entity: 'User',
        entityId: superAdmin.id,
        details: `Initial Super Administrator (${superAdmin.email}) created and system initialized.`,
      },
    });

    const token = await createSessionToken({
      userId: superAdmin.id,
      email: superAdmin.email,
      name: superAdmin.name,
      role: superAdmin.role,
      sessionVersion: 1,
      permissions,
    });

    const response = NextResponse.json({
      success: true,
      user: {
        id: superAdmin.id,
        email: superAdmin.email,
        name: superAdmin.name,
        nameDv: superAdmin.nameDv,
        role: superAdmin.role,
        permissions,
      },
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (err: unknown) {
    console.error('Setup error:', err);
    return NextResponse.json({ error: 'Failed to complete initial setup' }, { status: 500 });
  }
}

