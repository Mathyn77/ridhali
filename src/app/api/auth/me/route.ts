import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getEffectivePermissions } from '@/lib/permissions';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  const userCount = await prisma.user.count();
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null, initialized: userCount > 0 });
  }

  const permissions = getEffectivePermissions(user.role, user.granularPermissions);
  return NextResponse.json({
    initialized: userCount > 0,
    user: {
      ...user,
      permissions,
    },
  });
}

