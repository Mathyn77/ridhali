import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getCurrentUser } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';
import { prisma } from '@/lib/prisma';

export async function POST() {
  const user = await getCurrentUser();
  if (!user || (!hasPermission(user, 'manage_settings') && user.role !== 'SUPER_ADMIN')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  try {
    revalidatePath('/', 'layout');
    revalidatePath('/');

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'PURGE_CACHE',
        entity: 'System',
        entityId: 'isr-cache',
        details: 'Purged Next.js ISR and route cache across the site',
      },
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('Cache purge error:', err);
    return NextResponse.json({ error: err.message || 'Failed to purge cache' }, { status: 500 });
  }
}
