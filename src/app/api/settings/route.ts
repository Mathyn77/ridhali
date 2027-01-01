import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';
import {
  DEFAULT_WEBSITE_LANG_SETTINGS,
  DEFAULT_ADMIN_LANG_SETTINGS,
} from '@/lib/language-settings';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const key = searchParams.get('key') || searchParams.get('group');

  const allSettings = await prisma.siteSetting.findMany();
  const settingsMap: Record<string, unknown> = {};
  for (const s of allSettings) {
    try {
      settingsMap[s.key] = JSON.parse(s.value);
    } catch {
      settingsMap[s.key] = s.value;
    }
  }

  // Ensure default independent language settings are always provided
  if (!settingsMap.website_languages) {
    settingsMap.website_languages = DEFAULT_WEBSITE_LANG_SETTINGS;
  }
  if (!settingsMap.admin_languages) {
    settingsMap.admin_languages = DEFAULT_ADMIN_LANG_SETTINGS;
  }

  const user = await getCurrentUser();
  const canViewLogs =
    user &&
    (hasPermission(user, 'view_audit_logs') ||
      hasPermission(user, 'manage_settings') ||
      user.role === 'SUPER_ADMIN');

  const logs = canViewLogs
    ? await prisma.auditLog.findMany({
        take: 100,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { name: true, nameDv: true, email: true, role: true } },
        },
      })
    : [];

  if (key) {
    return NextResponse.json({
      settings: settingsMap[key] || {},
      auditLogs: logs,
    });
  }

  return NextResponse.json({
    settings: settingsMap.general || {},
    allSettings: settingsMap,
    auditLogs: logs,
  });
}

export async function PUT(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const settingKey = body._settingKey || 'general';
    const payload = { ...body };
    delete payload._settingKey;

    const designKeys = ['appearance', 'website_colors', 'header', 'footer', 'homepage', 'templates', 'responsive'];
    if (designKeys.includes(settingKey)) {
      if (
        !hasPermission(user, 'manage_appearance') &&
        !hasPermission(user, 'manage_settings') &&
        user.role !== 'SUPER_ADMIN' &&
        user.role !== 'ADMIN'
      ) {
        return NextResponse.json({ error: 'Permission denied: manage_appearance required' }, { status: 403 });
      }
    } else if (settingKey === 'seo') {
      if (
        !hasPermission(user, 'manage_seo') &&
        !hasPermission(user, 'manage_settings') &&
        user.role !== 'SUPER_ADMIN'
      ) {
        return NextResponse.json({ error: 'Permission denied: manage_seo required' }, { status: 403 });
      }
    } else if (settingKey === 'general' || settingKey === 'security') {
      if (!hasPermission(user, 'manage_settings') && user.role !== 'SUPER_ADMIN') {
        return NextResponse.json({ error: 'Permission denied: manage_settings required' }, { status: 403 });
      }
    } else if (settingKey === 'website_languages' || settingKey === 'admin_languages') {
      if (
        !hasPermission(user, 'manage_languages') &&
        !hasPermission(user, 'manage_settings') &&
        user.role !== 'SUPER_ADMIN' &&
        user.role !== 'ADMIN'
      ) {
        return NextResponse.json({ error: 'Permission denied: manage_languages required' }, { status: 403 });
      }

      // Safety Rule: Require at least one enabled language in each environment
      if (settingKey === 'website_languages') {
        if (!payload.dhivehiEnabled && !payload.englishEnabled) {
          return NextResponse.json(
            { error: 'Safety Violation: At least one language must remain enabled on the public website.' },
            { status: 400 }
          );
        }
        if (payload.defaultLanguage === 'dv' && !payload.dhivehiEnabled) {
          return NextResponse.json(
            { error: 'Cannot set Dhivehi as default while Dhivehi is disabled. Enable it first.' },
            { status: 400 }
          );
        }
        if (payload.defaultLanguage === 'en' && !payload.englishEnabled) {
          return NextResponse.json(
            { error: 'Cannot set English as default while English is disabled. Enable it first.' },
            { status: 400 }
          );
        }
      }

      if (settingKey === 'admin_languages') {
        if (!payload.englishEnabled && !payload.dhivehiEnabled) {
          return NextResponse.json(
            { error: 'Safety Violation: At least one language must remain enabled in the administration dashboard.' },
            { status: 400 }
          );
        }
        if (payload.defaultLanguage === 'en' && !payload.englishEnabled) {
          return NextResponse.json(
            { error: 'Cannot set English as default while English is disabled. Enable it first.' },
            { status: 400 }
          );
        }
        if (payload.defaultLanguage === 'dv' && !payload.dhivehiEnabled) {
          return NextResponse.json(
            { error: 'Cannot set Dhivehi as default while Dhivehi is disabled. Enable it first.' },
            { status: 400 }
          );
        }
      }
    }

    const updated = await prisma.siteSetting.upsert({
      where: { key: settingKey },
      update: { value: JSON.stringify(payload) },
      create: { key: settingKey, value: JSON.stringify(payload) },
    });

    try {
      await prisma.auditLog.create({
        data: {
          userId: user.id,
          action: `UPDATE_SETTINGS_${settingKey.toUpperCase()}`,
          entity: 'SiteSetting',
          entityId: updated.id,
          details: `Updated ${settingKey} configuration`,
        },
      });
    } catch {
      // Non-fatal if audit log foreign key is unavailable
    }

    return NextResponse.json({ settings: JSON.parse(updated.value) });
  } catch (err) {
    console.error('Update settings error:', err);
    return NextResponse.json({ error: 'Failed to update settings' }, { status: 500 });
  }
}
