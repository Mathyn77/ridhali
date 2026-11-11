import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getEffectivePermissions } from '@/lib/permissions';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  let userCount = 1;
  try {
    userCount = await prisma.user.count();
  } catch {
    userCount = 1;
  }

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
