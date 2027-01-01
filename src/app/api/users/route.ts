import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hashPassword, requirePermission, createSessionToken, SESSION_COOKIE_NAME } from '@/lib/auth';
import { getEffectivePermissions, hasPermission, Role } from '@/lib/permissions';
import { updateMasterAdminCredentials } from '@/lib/admin-store';
import { z } from 'zod';
import crypto from 'crypto';

const createUserSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  nameDv: z.string().optional(),
  email: z.string().email('Valid email is required'),
  password: z.string().min(8, 'Password must be at least 8 characters').optional(),
  role: z.enum(['SUPER_ADMIN', 'ADMIN', 'EDITOR', 'AUTHOR']),
  granularPermissions: z.array(z.string()).default([]),
  assignedLanguage: z.enum(['en', 'dv', 'both']).default('both'),
  accountStatus: z.enum(['ACTIVE', 'SUSPENDED', 'INACTIVE']).default('ACTIVE'),
  phone: z.string().optional(),
  avatarUrl: z.string().nullable().optional(),
  bio: z.string().optional(),
  bioDv: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requirePermission('manage_users');
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q')?.trim() || '';
  const roleFilter = searchParams.get('role');
  const statusFilter = searchParams.get('status');
  const langFilter = searchParams.get('lang');
  const sort = searchParams.get('sort') || 'created_desc';
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
  const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get('pageSize') || '50', 10)));

  const where: Record<string, unknown> = {};

  if (q) {
    where.OR = [
      { name: { contains: q } },
      { nameDv: { contains: q } },
      { email: { contains: q } },
    ];
  }

  if (roleFilter && roleFilter !== 'ALL') {
    where.role = roleFilter;
  }

  if (statusFilter && statusFilter !== 'ALL') {
    where.accountStatus = statusFilter;
  }

  if (langFilter && langFilter !== 'ALL') {
    where.assignedLanguage = langFilter;
  }

  const orderBy =
    sort === 'name_asc'
      ? [{ name: 'asc' as const }]
      : sort === 'last_login_desc'
      ? [{ lastLoginAt: 'desc' as const }]
      : [{ createdAt: 'desc' as const }];

  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        email: true,
        name: true,
        nameDv: true,
        role: true,
        granularPermissions: true,
        accountStatus: true,
        assignedLanguage: true,
        phone: true,
        avatarUrl: true,
        bio: true,
        bioDv: true,
        isActive: true,
        mustChangePassword: true,
        lastLoginAt: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            posts: true,
            revisions: true,
            assignedTranslations: true,
            assignedPosts: true,
          },
        },
      },
    }),
  ]);

  const formatted = users.map((u) => ({
    ...u,
    effectivePermissions: getEffectivePermissions(u.role, u.granularPermissions),
  }));

  return NextResponse.json({
    users: formatted,
    pagination: {
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  });
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission('manage_users');
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await req.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Validation error' },
        { status: 400 }
      );
    }

    const {
      name,
      nameDv,
      email,
      password,
      role,
      granularPermissions,
      assignedLanguage,
      accountStatus,
      phone,
      avatarUrl,
      bio,
      bioDv,
    } = parsed.data;

    // Security Check: Only an existing SUPER_ADMIN can create another SUPER_ADMIN
    if (role === 'SUPER_ADMIN' && auth.user.role !== 'SUPER_ADMIN') {
      return NextResponse.json(
        { error: 'Security policy: Only a Super Administrator can assign the SUPER_ADMIN role.' },
        { status: 403 }
      );
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      return NextResponse.json({ error: 'An account with this email already exists' }, { status: 409 });
    }

    // Auto-generate a one-time first-login password if none supplied; require user to change it on first login
    const generatedTempPassword =
      password && password.trim().length >= 8
        ? password.trim()
        : `Ridhali-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const passwordHash = await hashPassword(generatedTempPassword);
    const created = await prisma.user.create({
      data: {
        name,
        nameDv: nameDv || null,
        email: normalizedEmail,
        passwordHash,
        role: role as Role,
        granularPermissions: JSON.stringify(granularPermissions),
        assignedLanguage,
        accountStatus,
        phone: phone || null,
        avatarUrl: avatarUrl || null,
        bio: bio || null,
        bioDv: bioDv || null,
        isActive: accountStatus === 'ACTIVE',
        mustChangePassword: true,
        sessionVersion: 1,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: auth.user.id,
        action: 'ADMIN_CREATE_USER',
        entity: 'User',
        entityId: created.id,
        details: `Created user "${created.name}" (${created.email}) with role ${created.role} (mustChangePassword=true)`,
      },
    });

    return NextResponse.json({
      temporaryPassword: generatedTempPassword,
      user: {
        id: created.id,
        name: created.name,
        nameDv: created.nameDv,
        email: created.email,
        avatarUrl: created.avatarUrl,
        role: created.role,
        accountStatus: created.accountStatus,
        assignedLanguage: created.assignedLanguage,
        mustChangePassword: created.mustChangePassword,
        effectivePermissions: getEffectivePermissions(created.role, created.granularPermissions),
        createdAt: created.createdAt,
      },
    });
  } catch (err) {
    console.error('Create user error:', err);
    return NextResponse.json({ error: 'Failed to create user account' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requirePermission('manage_users');
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await req.json();
    const {
      userId,
      email,
      role,
      granularPermissions,
      accountStatus,
      assignedLanguage,
      isActive,
      name,
      nameDv,
      phone,
      avatarUrl,
      bio,
      bioDv,
      password,
      forcePasswordChange,
      action,
    } = body;

    if (!userId) {
      return NextResponse.json({ error: 'userId is required' }, { status: 400 });
    }

    const targetUser = await prisma.user.findUnique({ where: { id: userId } });
    if (!targetUser) {
      return NextResponse.json({ error: 'Target user not found' }, { status: 404 });
    }

    // Security Check: Protect the last active Super Administrator from demotion, deactivation or suspension
    if (targetUser.role === 'SUPER_ADMIN') {
      const activeSuperAdmins = await prisma.user.count({
        where: { role: 'SUPER_ADMIN', accountStatus: 'ACTIVE', isActive: true },
      });

      const isDemoting = role && role !== 'SUPER_ADMIN';
      const isDeactivating = (accountStatus && accountStatus !== 'ACTIVE') || isActive === false;

      if (activeSuperAdmins <= 1 && (isDemoting || isDeactivating)) {
        return NextResponse.json(
          {
            error:
              'Security policy: Cannot demote, suspend, or deactivate the last active Super Administrator.',
          },
          { status: 403 }
        );
      }
    }

    // Role Escalation Guard: Non-Super Admin cannot promote anyone to Super Admin
    if (role === 'SUPER_ADMIN' && auth.user.role !== 'SUPER_ADMIN') {
      return NextResponse.json(
        { error: 'Only a Super Administrator can assign the SUPER_ADMIN role.' },
        { status: 403 }
      );
    }

    // Handle Specialized Action: Revoke All Sessions
    if (action === 'revoke_sessions') {
      const updated = await prisma.user.update({
        where: { id: userId },
        data: { sessionVersion: { increment: 1 } },
      });

      await prisma.auditLog.create({
        data: {
          userId: auth.user.id,
          action: 'REVOKE_USER_SESSIONS',
          entity: 'User',
          entityId: targetUser.id,
          details: `Revoked all active sessions for ${targetUser.email} (sessionVersion=${updated.sessionVersion})`,
        },
      });

      return NextResponse.json({ success: true, message: 'All active sessions revoked immediately.' });
    }

    // Handle Specialized Action: Initiate Secure Password Reset
    if (action === 'initiate_password_reset') {
      const resetToken = crypto.randomBytes(32).toString('hex');
      const resetTokenExpiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24); // 24 hours

      await prisma.user.update({
        where: { id: userId },
        data: {
          resetToken,
          resetTokenExpiresAt,
          mustChangePassword: true,
          sessionVersion: { increment: 1 }, // Invalidate current sessions
        },
      });

      await prisma.auditLog.create({
        data: {
          userId: auth.user.id,
          action: 'INITIATE_PASSWORD_RESET',
          entity: 'User',
          entityId: targetUser.id,
          details: `Initiated secure password reset for ${targetUser.email}`,
        },
      });

      return NextResponse.json({
        success: true,
        message: 'Password reset initiated. Reset token generated and existing sessions revoked.',
      });
    }

    const updateData: Record<string, unknown> = {};

    // Email update (SUPER_ADMIN only)
    if (typeof email === 'string' && email.trim().length > 0) {
      const normalizedEmail = email.toLowerCase().trim();
      if (normalizedEmail !== targetUser.email) {
        if (auth.user.role !== 'SUPER_ADMIN') {
          return NextResponse.json(
            { error: 'Only a Super Administrator can change user email addresses.' },
            { status: 403 }
          );
        }
        const emailCheck = z.string().email('Valid email address is required').safeParse(normalizedEmail);
        if (!emailCheck.success) {
          return NextResponse.json({ error: 'Valid email address is required' }, { status: 400 });
        }
        const existingEmail = await prisma.user.findUnique({ where: { email: normalizedEmail } });
        if (existingEmail && existingEmail.id !== targetUser.id) {
          return NextResponse.json({ error: 'An account with this email already exists' }, { status: 409 });
        }
        updateData.email = normalizedEmail;
      }
    }

    if (name) updateData.name = name;
    if (nameDv !== undefined) updateData.nameDv = nameDv;
    if (phone !== undefined) updateData.phone = phone;
    if (avatarUrl !== undefined) updateData.avatarUrl = avatarUrl;
    if (bio !== undefined) updateData.bio = bio;
    if (bioDv !== undefined) updateData.bioDv = bioDv;
    if (assignedLanguage) updateData.assignedLanguage = assignedLanguage;

    // Role and Permissions update
    if (role) {
      if (!hasPermission(auth.user, 'manage_roles') && auth.user.role !== 'SUPER_ADMIN') {
        return NextResponse.json({ error: 'Permission denied: manage_roles required' }, { status: 403 });
      }
      updateData.role = role;
    }

    if (Array.isArray(granularPermissions)) {
      if (!hasPermission(auth.user, 'manage_roles') && auth.user.role !== 'SUPER_ADMIN') {
        return NextResponse.json({ error: 'Permission denied: manage_roles required' }, { status: 403 });
      }
      updateData.granularPermissions = JSON.stringify(granularPermissions);
    }

    // Status change (Active, Suspended, Inactive)
    if (accountStatus) {
      updateData.accountStatus = accountStatus;
      updateData.isActive = accountStatus === 'ACTIVE';

      // If suspending or deactivating, automatically increment sessionVersion to revoke active sessions
      if (accountStatus === 'SUSPENDED' || accountStatus === 'INACTIVE') {
        updateData.sessionVersion = { increment: 1 };
      }
    } else if (typeof isActive === 'boolean') {
      updateData.isActive = isActive;
      updateData.accountStatus = isActive ? 'ACTIVE' : 'INACTIVE';
      if (!isActive) {
        updateData.sessionVersion = { increment: 1 };
      }
    }

    // Administrator password reset / Super Admin self password change
    const trimmedPassword = typeof password === 'string' ? password.trim() : '';
    if (trimmedPassword.length > 0) {
      if (trimmedPassword.length < 8) {
        return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400 });
      }
      updateData.passwordHash = await hashPassword(trimmedPassword);
      updateData.sessionVersion = { increment: 1 }; // Invalidate existing sessions on password change
      if (userId === auth.user.id) {
        updateData.mustChangePassword = false;
      } else {
        updateData.mustChangePassword = forcePasswordChange !== false;
      }
    }

    const nextEmail = (updateData.email as string) || targetUser.email;
    if (targetUser.role === 'SUPER_ADMIN') {
      try {
        await updateMasterAdminCredentials({
          username: name || undefined,
          password: trimmedPassword || undefined,
          email: nextEmail,
        });
      } catch (e) {
        console.warn('Failed to sync master admin credentials:', e);
      }
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: updateData,
    });

    await prisma.auditLog.create({
      data: {
        userId: auth.user.id,
        action: trimmedPassword ? 'ADMIN_UPDATE_USER_PASSWORD' : 'ADMIN_UPDATE_USER',
        entity: 'User',
        entityId: updated.id,
        details: `Updated user ${updated.email} (role=${updated.role}, status=${updated.accountStatus}${
          updateData.email ? `, emailChangedFrom=${targetUser.email}` : ''
        }${trimmedPassword ? ', passwordUpdated=true' : ''})`,
      },
    });

    const effectivePermissions = getEffectivePermissions(updated.role, updated.granularPermissions);
    const response = NextResponse.json({
      user: {
        id: updated.id,
        email: updated.email,
        name: updated.name,
        nameDv: updated.nameDv,
        role: updated.role,
        accountStatus: updated.accountStatus,
        assignedLanguage: updated.assignedLanguage,
        phone: updated.phone,
        avatarUrl: updated.avatarUrl,
        isActive: updated.isActive,
        mustChangePassword: updated.mustChangePassword,
        lastLoginAt: updated.lastLoginAt,
        effectivePermissions,
      },
    });

    // Keep the current user signed in if they updated their own email/password/name
    if (userId === auth.user.id && (trimmedPassword || updateData.email || updateData.name)) {
      const token = await createSessionToken({
        userId: updated.id,
        email: updated.email,
        name: updated.name,
        role: updated.role,
        sessionVersion: updated.sessionVersion,
        permissions: effectivePermissions,
      });
      response.cookies.set(SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
      });
    }

    return response;
  } catch (err) {
    console.error('Update user error:', err);
    return NextResponse.json({ error: 'Failed to update user' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requirePermission('manage_users');
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(req.url);
  const userId = searchParams.get('id');

  if (!userId) {
    return NextResponse.json({ error: 'User id is required' }, { status: 400 });
  }

  if (userId === auth.user.id) {
    return NextResponse.json({ error: 'Cannot delete your own account' }, { status: 400 });
  }

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  // Security Check: Protect last active Super Admin
  if (target.role === 'SUPER_ADMIN') {
    const superAdminCount = await prisma.user.count({ where: { role: 'SUPER_ADMIN' } });
    if (superAdminCount <= 1) {
      return NextResponse.json(
        { error: 'Cannot delete the only Super Administrator in the system' },
        { status: 403 }
      );
    }
  }

  // Preserve data integrity: reassign authored records to administrator performing delete
  await prisma.$transaction([
    // Reassign authored posts to deleting admin
    prisma.post.updateMany({
      where: { authorId: userId },
      data: { authorId: auth.user.id },
    }),
    // Clear translator assignments
    prisma.post.updateMany({
      where: { translatorId: userId },
      data: { translatorId: null },
    }),
    // Clear editor assignments
    prisma.post.updateMany({
      where: { assignedEditorId: userId },
      data: { assignedEditorId: null },
    }),
    // Reassign uploaded media to deleting admin
    prisma.media.updateMany({
      where: { uploadedBy: userId },
      data: { uploadedBy: auth.user.id },
    }),
    // Reassign article revisions to deleting admin
    prisma.revision.updateMany({
      where: { editorId: userId },
      data: { editorId: auth.user.id },
    }),
    // Delete the user record
    prisma.user.delete({ where: { id: userId } }),
  ]);

  await prisma.auditLog.create({
    data: {
      userId: auth.user.id,
      action: 'ADMIN_DELETE_USER',
      entity: 'User',
      entityId: userId,
      details: `Permanently deleted user account ${target.email} (${target.role}) and safely reassigned authored records to ${auth.user.email}`,
    },
  });

  return NextResponse.json({ success: true });
}
