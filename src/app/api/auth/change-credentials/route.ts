import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser, hashPassword } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { updateMasterAdminCredentials, getMasterAdminCredentials } from '@/lib/admin-store';

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ error: 'Permission denied: Super Administrator access required.' }, { status: 403 });
    }

    const body = await req.json();
    const newUsername = (body.username || '').toLowerCase().trim();
    const newPassword = body.password || '';
    const newEmail = (body.email || (newUsername ? `${newUsername}@ridhali.mv` : '')).toLowerCase().trim();

    if (!newUsername && !newPassword && !newEmail) {
      return NextResponse.json({ error: 'At least one field (username, password, email) is required.' }, { status: 400 });
    }

    if (newPassword && newPassword.length < 6) {
      return NextResponse.json({ error: 'Password must be at least 6 characters long.' }, { status: 400 });
    }

    // 1. Update persistent master admin config
    const updatedRecord = await updateMasterAdminCredentials({
      username: newUsername || undefined,
      password: newPassword || undefined,
      email: newEmail || undefined,
    });

    // 2. Update database record if database is reachable
    try {
      const master = getMasterAdminCredentials();
      const existingUser = await prisma.user.findFirst({
        where: {
          OR: [{ id: user.id }, { email: user.email }, { name: user.name }],
        },
      });

      if (existingUser) {
        const updateData: any = {};
        if (newUsername) updateData.name = newUsername;
        if (newEmail) updateData.email = newEmail;
        if (newPassword) updateData.passwordHash = await hashPassword(newPassword);

        await prisma.user.update({
          where: { id: existingUser.id },
          data: updateData,
        });
        console.log(`[AUTH] Updated database user account for ${existingUser.name}.`);
      }
    } catch (dbErr) {
      console.warn('[AUTH] Database update skipped during credential change:', dbErr);
    }

    return NextResponse.json({
      success: true,
      message: 'Admin credentials successfully updated. New credentials are saved and active.',
      credentials: {
        username: updatedRecord?.username,
        email: updatedRecord?.email,
      },
    });
  } catch (err: any) {
    console.error('Change credentials error:', err);
    return NextResponse.json({ error: err.message || 'Failed to update credentials.' }, { status: 500 });
  }
}

