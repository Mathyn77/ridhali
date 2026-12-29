export type Role = 'SUPER_ADMIN' | 'ADMIN' | 'EDITOR' | 'AUTHOR';

export type Permission =
  | 'view_dashboard'
  | 'manage_users'
  | 'manage_roles'
  | 'manage_settings'
  | 'manage_seo'
  | 'manage_appearance'
  | 'view_audit_logs'
  | 'view_pages'
  | 'create_page'
  | 'edit_own_page'
  | 'edit_any_page'
  | 'publish_page'
  | 'delete_page'
  | 'view_posts'
  | 'create_post'
  | 'edit_own_post'
  | 'edit_any_post'
  | 'submit_for_review'
  | 'review_content'
  | 'publish_post'
  | 'delete_post'
  | 'manage_categories'
  | 'edit_english_content'
  | 'edit_dhivehi_content'
  | 'view_media'
  | 'upload_media'
  | 'edit_media'
  | 'delete_media'
  | 'manage_media'
  | 'download_private_media'
  | 'manage_menus'
  | 'manage_reusable_sections'
  | 'use_page_builder'
  | 'manage_translations'
  | 'edit_post'
  | 'moderate_comments'
  | 'manage_languages';

export const ALL_PERMISSIONS: { key: Permission; labelEn: string; labelDv: string; group: string }[] = [
  // Administration & Settings
  { key: 'view_dashboard', labelEn: 'Access Admin Dashboard', labelDv: 'އެޑްމިން ޑޭޝްބޯޑަށް ވަނުން', group: 'Administration' },
  { key: 'manage_users', labelEn: 'Create & Manage User Accounts', labelDv: 'ޔޫޒަރުން އުފެއްދުމާއި ބެލެހެއްޓުން', group: 'Administration' },
  { key: 'manage_roles', labelEn: 'Assign Roles & Permissions', labelDv: 'ރޯލްތަކާއި ހުއްދަތައް ކަނޑައެޅުން', group: 'Administration' },
  { key: 'manage_settings', labelEn: 'Configure General System Settings', labelDv: 'ވެބްސައިޓްގެ އާންމު ސެޓިންގްސް ބަދަލުކުރުން', group: 'Administration' },
  { key: 'manage_appearance', labelEn: 'Manage Appearance, Header, Footer & Ads', labelDv: 'ވެބްސައިޓްގެ ސިފައާއި އިޝްތިހާރު ބެލެހެއްޓުން', group: 'Administration' },
  { key: 'view_audit_logs', labelEn: 'Inspect Security & Activity Logs', labelDv: 'ސެކިއުރިޓީ އަދި އެކްޓިވިޓީ ލޮގް ބެލުން', group: 'Administration' },

  // Articles & Live Blog
  { key: 'view_posts', labelEn: 'View Articles & Live Blogs', labelDv: 'ލިޔުންތަކާއި ލައިވް ބްލޮގް ބެލުން', group: 'Content' },
  { key: 'create_post', labelEn: 'Create Articles & Live Blogs', labelDv: 'ލިޔުންތަކާއި ލައިވް ބްލޮގް އުފެއްދުން', group: 'Content' },
  { key: 'edit_own_post', labelEn: 'Edit Own Articles', labelDv: 'އަމިއްލަ ލިޔުންތައް އިޞްލާޙުކުރުން', group: 'Content' },
  { key: 'edit_any_post', labelEn: 'Edit Any Author’s Articles', labelDv: 'ހުރިހާ ލިޔުންތެރިންގެ ލިޔުންތައް އިޞްލާޙުކުރުން', group: 'Content' },
  { key: 'submit_for_review', labelEn: 'Submit Articles for Review', labelDv: 'ލިޔުން ފާސްކުރުމަށް ފޮނުވުން', group: 'Content' },
  { key: 'review_content', labelEn: 'Review & Approve Articles', labelDv: 'ލިޔުންތައް ރިވިއުކޮށް ފާސްކުރުން', group: 'Content' },
  { key: 'publish_post', labelEn: 'Publish Articles & Live Blogs', labelDv: 'ލިޔުންތައް ޝާއިޢުކުރުން', group: 'Content' },
  { key: 'delete_post', labelEn: 'Delete Articles & Live Blogs', labelDv: 'ލިޔުންތައް ފޮހެލުން', group: 'Content' },
  { key: 'manage_categories', labelEn: 'Manage Categories', labelDv: 'ކެޓަގަރީތައް ބެލެހެއްޓުން', group: 'Content' },
  { key: 'moderate_comments', labelEn: 'Moderate Reader Comments', labelDv: 'ކިޔުންތެރިންގެ ޚިޔާލުތައް ބެލެހެއްޓުން', group: 'Content' },

  // Pages
  { key: 'view_pages', labelEn: 'View Pages', labelDv: 'ޞަފްޙާތައް ބެލުން', group: 'Pages' },
  { key: 'create_page', labelEn: 'Create Pages', labelDv: 'އައު ޞަފްޙާ އުފެއްދުން', group: 'Pages' },
  { key: 'edit_own_page', labelEn: 'Edit Own Pages', labelDv: 'އަމިއްލަ ޞަފްޙާތައް އިޞްލާޙުކުރުން', group: 'Pages' },
  { key: 'edit_any_page', labelEn: 'Edit Any Page', labelDv: 'ހުރިހާ ޞަފްޙާތައް އިޞްލާޙުކުރުން', group: 'Pages' },
  { key: 'publish_page', labelEn: 'Publish & Unpublish Pages', labelDv: 'ޞަފްޙާތައް ޝާއިޢުކުރުން', group: 'Pages' },
  { key: 'delete_page', labelEn: 'Delete Pages', labelDv: 'ޞަފްޙާތައް ފޮހެލުން', group: 'Pages' },

  // Media Library
  { key: 'view_media', labelEn: 'Browse Media Library', labelDv: 'މީޑިއާ ލައިބްރަރީ ބެލުން', group: 'Media Library' },
  { key: 'upload_media', labelEn: 'Upload Files to Media Library', labelDv: 'މީޑިއާ ފައިލް އަޕްލޯޑްކުރުން', group: 'Media Library' },
  { key: 'edit_media', labelEn: 'Edit Media Details & Images', labelDv: 'މީޑިއާގެ މަޢުލޫމާތު އިޞްލާޙުކުރުން', group: 'Media Library' },
  { key: 'delete_media', labelEn: 'Delete Media Files', labelDv: 'މީޑިއާ ފައިލް ފޮހެލުން', group: 'Media Library' },
  { key: 'manage_media', labelEn: 'Full Media Library Administration', labelDv: 'މީޑިއާ ލައިބްރަރީ ފުރިހަމައަށް ބެލެހެއްޓުން', group: 'Media Library' },
];

export const ROLE_DEFAULT_PERMISSIONS: Record<Role, Permission[]> = {
  SUPER_ADMIN: ALL_PERMISSIONS.map((p) => p.key),
  ADMIN: [
    'view_dashboard',
    'manage_users',
    'manage_roles',
    'manage_settings',
    'manage_appearance',
    'view_audit_logs',
    'view_pages',
    'create_page',
    'edit_own_page',
    'edit_any_page',
    'publish_page',
    'delete_page',
    'view_posts',
    'create_post',
    'edit_own_post',
    'edit_any_post',
    'submit_for_review',
    'review_content',
    'publish_post',
    'delete_post',
    'manage_categories',
    'moderate_comments',
    'view_media',
    'upload_media',
    'edit_media',
    'delete_media',
    'manage_media',
  ],
  EDITOR: [
    'view_dashboard',
    'view_pages',
    'create_page',
    'edit_own_page',
    'edit_any_page',
    'view_posts',
    'create_post',
    'edit_own_post',
    'edit_any_post',
    'submit_for_review',
    'review_content',
    'manage_categories',
    'moderate_comments',
    'view_media',
    'upload_media',
    'edit_media',
    'manage_media',
  ],
  AUTHOR: [
    'view_dashboard',
    'view_pages',
    'create_page',
    'edit_own_page',
    'view_posts',
    'create_post',
    'edit_own_post',
    'submit_for_review',
    'view_media',
    'upload_media',
    'edit_media',
  ],
};

export function getEffectivePermissions(role: string, granularJson?: string | null): Permission[] {
  const base = ROLE_DEFAULT_PERMISSIONS[(role as Role)] || [];
  let extra: Permission[] = [];
  if (granularJson) {
    try {
      const parsed = JSON.parse(granularJson);
      if (Array.isArray(parsed)) {
        extra = parsed as Permission[];
      }
    } catch {
      // ignore invalid JSON
    }
  }
  return Array.from(new Set([...base, ...extra]));
}

export function hasPermission(
  user: { role: string; granularPermissions?: string | null } | null | undefined,
  permission: Permission
): boolean {
  if (!user) return false;
  if (user.role === 'SUPER_ADMIN') return true;
  const effective = getEffectivePermissions(user.role, user.granularPermissions);
  return effective.includes(permission);
}
