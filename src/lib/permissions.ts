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
  { key: 'manage_roles', labelEn: 'Assign Roles & Granular Permissions', labelDv: 'ރޯލްތަކާއި ހުއްދަތައް ކަނޑައެޅުން', group: 'Administration' },
  { key: 'manage_settings', labelEn: 'Configure General System Settings', labelDv: 'ވެބްސައިޓްގެ އާންމު ސެޓިންގްސް ބަދަލުކުރުން', group: 'Administration' },
  { key: 'manage_seo', labelEn: 'Configure SEO & Indexing Settings', labelDv: 'އެސް.އީ.އޯ ސެޓިންގްސް ބެލެހެއްޓުން', group: 'Administration' },
  { key: 'manage_appearance', labelEn: 'Manage Theme & Brand Appearance', labelDv: 'ވެބްސައިޓްގެ ސިފައާއި ތީމް ބެލެހެއްޓުން', group: 'Administration' },
  { key: 'view_audit_logs', labelEn: 'Inspect Security & Activity Logs', labelDv: 'ސެކިއުރިޓީ އަދި އެކްޓިވިޓީ ލޮގް ބެލުން', group: 'Administration' },

  // Page Management
  { key: 'view_pages', labelEn: 'View Pages List', labelDv: 'ޞަފްޙާތަކުގެ ލިސްޓު ބެލުން', group: 'Pages' },
  { key: 'create_page', labelEn: 'Create & Duplicate Pages', labelDv: 'އައު ޞަފްޙާ އުފެއްދުން', group: 'Pages' },
  { key: 'edit_own_page', labelEn: 'Edit Own Pages', labelDv: 'އަމިއްލަ ޞަފްޙާތައް އިޞްލާޙުކުރުން', group: 'Pages' },
  { key: 'edit_any_page', labelEn: 'Edit Any Page & Hierarchy', labelDv: 'ހުރިހާ ޞަފްޙާތައް އިޞްލާޙުކުރުން', group: 'Pages' },
  { key: 'publish_page', labelEn: 'Publish, Unpublish & Archive Pages', labelDv: 'ޞަފްޙާތައް ޝާއިޢުކުރުމާއި އާކައިވްކުރުން', group: 'Pages' },
  { key: 'delete_page', labelEn: 'Permanently Delete Pages', labelDv: 'ޞަފްޙާތައް ފޮހެލުން', group: 'Pages' },

  // Posts & Editorial Workflow
  { key: 'view_posts', labelEn: 'View Posts & Articles', labelDv: 'ލިޔުންތަކާއި ޚަބަރުތައް ބެލުން', group: 'Editorial' },
  { key: 'create_post', labelEn: 'Create Articles & Posts', labelDv: 'ލިޔުންތަކާއި ޚަބަރު އުފެއްދުން', group: 'Editorial' },
  { key: 'edit_own_post', labelEn: 'Edit Own Articles', labelDv: 'އަމިއްލަ ލިޔުންތައް އިޞްލާޙުކުރުން', group: 'Editorial' },
  { key: 'edit_any_post', labelEn: 'Edit Any Author’s Articles', labelDv: 'ހުރިހާ ލިޔުންތެރިންގެ ލިޔުންތައް އިޞްލާޙުކުރުން', group: 'Editorial' },
  { key: 'submit_for_review', labelEn: 'Submit Content for Editorial Review', labelDv: 'ލިޔުން ފާސްކުރުމަށް ފޮނުވުން', group: 'Editorial' },
  { key: 'review_content', labelEn: 'Review, Approve & Request Changes', labelDv: 'ލިޔުންތައް ރިވިއުކޮށް އިޞްލާޙުތައް އެދުން', group: 'Editorial' },
  { key: 'publish_post', labelEn: 'Approve & Publish Articles', labelDv: 'ލިޔުންތައް ފާސްކޮށް ޝާއިޢުކުރުން', group: 'Editorial' },
  { key: 'delete_post', labelEn: 'Delete Articles', labelDv: 'ލިޔުންތައް ފޮހެލުން', group: 'Editorial' },
  { key: 'manage_categories', labelEn: 'Manage Categories & Topics', labelDv: 'ކެޓަގަރީތައް ބެލެހެއްޓުން', group: 'Editorial' },
  { key: 'edit_english_content', labelEn: 'Edit English (LTR) Content', labelDv: 'އިނގިރޭސި ބައި އިޞްލާޙުކުރުން', group: 'Editorial' },
  { key: 'edit_dhivehi_content', labelEn: 'Edit Dhivehi (Thaana RTL) Content', labelDv: 'ދިވެހި ބައި އިޞްލާޙުކުރުން', group: 'Editorial' },

  // Media Library
  { key: 'view_media', labelEn: 'Browse Media Library', labelDv: 'މީޑިއާ ލައިބްރަރީ ބެލުން', group: 'Media Library' },
  { key: 'upload_media', labelEn: 'Upload Files to Media Library', labelDv: 'މީޑިއާ ފައިލް އަޕްލޯޑްކުރުން', group: 'Media Library' },
  { key: 'edit_media', labelEn: 'Edit Media Metadata & Permissions', labelDv: 'މީޑިއާގެ މަޢުލޫމާތު އިޞްލާޙުކުރުން', group: 'Media Library' },
  { key: 'delete_media', labelEn: 'Delete Media Files', labelDv: 'މީޑިއާ ފައިލް ފޮހެލުން', group: 'Media Library' },
  { key: 'manage_media', labelEn: 'Full Media Library Administration', labelDv: 'މީޑިއާ ލައިބްރަރީ ފުރިހަމައަށް ބެލެހެއްޓުން', group: 'Media Library' },
  { key: 'download_private_media', labelEn: 'Download Restricted Member Files', labelDv: 'މެންބަރުންގެ ޕްރައިވެޓް ފައިލް ޑައުންލޯޑްކުރުން', group: 'Media Library' },

  // Menus, Builder & Localization
  { key: 'manage_menus', labelEn: 'Manage Navigation Menus', labelDv: 'ނެވިގޭޝަން މެނޫތައް ބެލެހެއްޓުން', group: 'Builder & Navigation' },
  { key: 'manage_reusable_sections', labelEn: 'Manage Reusable Builder Sections', labelDv: 'ރީޔޫސަބަލް ސެކްޝަންތައް ބެލެހެއްޓުން', group: 'Builder & Navigation' },
  { key: 'use_page_builder', labelEn: 'Use Visual Drag-and-Drop Page Builder', labelDv: 'ވިޜުއަލް ޕޭޖް ބިލްޑަރ ބޭނުންކުރުން', group: 'Builder & Navigation' },
  { key: 'manage_translations', labelEn: 'Manage English & Dhivehi Translations', labelDv: 'އިނގިރޭސި އަދި ދިވެހި ތަރުޖަމާ ބެލެހެއްޓުން', group: 'Localization' },
];

export const ROLE_DEFAULT_PERMISSIONS: Record<Role, Permission[]> = {
  SUPER_ADMIN: ALL_PERMISSIONS.map((p) => p.key),
  ADMIN: [
    'view_dashboard',
    'manage_users',
    'manage_roles',
    'manage_settings',
    'manage_seo',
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
    'edit_english_content',
    'edit_dhivehi_content',
    'view_media',
    'upload_media',
    'edit_media',
    'delete_media',
    'manage_media',
    'download_private_media',
    'manage_menus',
    'manage_reusable_sections',
    'use_page_builder',
    'manage_translations',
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
    'publish_post',
    'manage_categories',
    'edit_english_content',
    'edit_dhivehi_content',
    'view_media',
    'upload_media',
    'edit_media',
    'manage_media',
    'download_private_media',
    'manage_menus',
    'manage_reusable_sections',
    'use_page_builder',
    'manage_translations',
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
    'edit_english_content',
    'edit_dhivehi_content',
    'view_media',
    'upload_media',
    'edit_media',
    'download_private_media',
    'manage_translations',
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
