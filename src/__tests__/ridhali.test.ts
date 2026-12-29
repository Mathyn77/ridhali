import { describe, it, expect } from 'vitest';
import {
  getEffectivePermissions,
  hasPermission,
  ROLE_DEFAULT_PERMISSIONS,
} from '@/lib/permissions';
import { dictionaries } from '@/lib/i18n';
import { BLOCK_CATALOG } from '@/lib/builder-types';
import { hashPassword, verifyPassword, createSessionToken, verifySessionToken } from '@/lib/auth';

describe('Ridhali Platform — Core Architecture & Security Suite', () => {
  it('enforces granular RBAC permissions and role inheritance accurately', () => {
    const authorPerms = getEffectivePermissions('AUTHOR');
    expect(authorPerms).toContain('create_post');
    expect(authorPerms).not.toContain('manage_users');

    // Author granted explicit granular permission to use page builder
    const elevatedAuthor = {
      role: 'AUTHOR',
      granularPermissions: JSON.stringify(['use_page_builder', 'publish_post']),
    };
    expect(hasPermission(elevatedAuthor, 'use_page_builder')).toBe(true);
    expect(hasPermission(elevatedAuthor, 'publish_post')).toBe(true);
    expect(hasPermission(elevatedAuthor, 'manage_users')).toBe(false);

    // Super Admin always has all permissions
    const superAdmin = { role: 'SUPER_ADMIN', granularPermissions: '[]' };
    expect(hasPermission(superAdmin, 'manage_users')).toBe(true);
    expect(hasPermission(superAdmin, 'publish_post')).toBe(true);
    expect(ROLE_DEFAULT_PERMISSIONS.EDITOR).toContain('moderate_comments');
    expect(ROLE_DEFAULT_PERMISSIONS.EDITOR).not.toContain('manage_seo');
  });

  it('hashes passwords with bcrypt and signs/verifies JWT session tokens', async () => {
    const raw = 'StrongRidhaliSecret#2026';
    const hash = await hashPassword(raw);
    expect(hash).not.toEqual(raw);
    expect(await verifyPassword(raw, hash)).toBe(true);
    expect(await verifyPassword('WrongPass', hash)).toBe(false);

    const token = await createSessionToken({
      userId: 'usr_test_1',
      email: 'editor@ridhali.mv',
      name: 'Test Editor',
      role: 'EDITOR',
      permissions: ['create_post', 'use_page_builder'],
    });
    const decoded = await verifySessionToken(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.email).toBe('editor@ridhali.mv');
    expect(decoded?.role).toBe('EDITOR');
  });

  it('provides complete English (LTR) and Dhivehi Thaana (RTL) localization dictionaries', () => {
    expect(dictionaries.en.dir).toBe('ltr');
    expect(dictionaries.dv.dir).toBe('rtl');
    expect(dictionaries.en.brand.name).toBe('Ridhali');
    expect(dictionaries.dv.brand.name).toBe('ރިދަލި');
    expect(Object.keys(dictionaries.en.nav)).toEqual(Object.keys(dictionaries.dv.nav));
    expect(Object.keys(dictionaries.en.admin)).toEqual(Object.keys(dictionaries.dv.admin));
  });

  it('validates bilingual Drag-and-Drop Page Builder block catalog defaults', () => {
    expect(BLOCK_CATALOG.length).toBeGreaterThanOrEqual(8);
    for (const block of BLOCK_CATALOG) {
      expect(block.nameEn.length).toBeGreaterThan(0);
      expect(block.nameDv.length).toBeGreaterThan(0);
      expect(block.defaultStyle).toBeDefined();
    }
  });
});

