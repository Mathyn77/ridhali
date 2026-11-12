const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

const ALL_PERMISSION_KEYS = [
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
  'edit_post',
  'view_analytics',
  'moderate_comments',
  'manage_languages',
];

async function bootstrapSuperAdmin() {
  console.log('--- Ridhali CMS: Administrator Bootstrap Verification ---');

  // Verify database connectivity
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (err) {
    console.error('❌ [BOOTSTRAP] Database is currently unreachable:', err.message);
    return;
  }

  // Check if any Super Administrator account already exists
  const existingSuperAdmin = await prisma.user.findFirst({
    where: { role: 'SUPER_ADMIN' },
    select: { id: true, email: true, name: true, createdAt: true },
  });

  if (existingSuperAdmin) {
    console.log(`ℹ️ [BOOTSTRAP] Existing Super Administrator detected (${existingSuperAdmin.email}).`);
    console.log('   No duplicate administrator created. Existing records preserved.');
    return;
  }

  // Read bootstrap credentials from environment variables
  const email = (process.env.INITIAL_ADMIN_EMAIL || '').toLowerCase().trim();
  let username = (process.env.INITIAL_ADMIN_USERNAME || '').toLowerCase().trim();
  const password = process.env.INITIAL_ADMIN_PASSWORD || '';
  const nameDv = process.env.INITIAL_ADMIN_NAME_DV || 'ރިދަލި އެޑްމިން';

  if (!email || !password) {
    console.log('ℹ️ [BOOTSTRAP] Initial admin credentials not provided via environment.');
    console.log('   To initialize an administrator on startup, provide INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_PASSWORD.');
    return;
  }

  if (!email.includes('@')) {
    console.error('❌ [BOOTSTRAP] Invalid email format provided for initial administrator.');
    return;
  }

  if (password.length < 8) {
    console.error('❌ [BOOTSTRAP] Initial administrator password must be at least 8 characters long.');
    return;
  }

  if (!username) {
    username = email.split('@')[0];
  }

  // Hash password securely with bcrypt (cost factor 12)
  const passwordHash = await bcrypt.hash(password, 12);
  const permissionsList = JSON.stringify(ALL_PERMISSION_KEYS);

  const admin = await prisma.user.create({
    data: {
      name: username,
      nameDv,
      email,
      passwordHash,
      role: 'SUPER_ADMIN',
      granularPermissions: permissionsList,
      accountStatus: 'ACTIVE',
      assignedLanguage: 'both',
      isActive: true,
      mustChangePassword: false,
    },
  });

  console.log('✅ [BOOTSTRAP] Initial Super Administrator account successfully created.');
  console.log(`   User ID:  ${admin.id}`);
  console.log(`   Username: ${admin.name}`);
  console.log(`   Email:    ${admin.email}`);
  console.log(`   Role:     ${admin.role}`);
  console.log('   Password has been hashed and stored securely.');
}

bootstrapSuperAdmin()
  .catch((err) => {
    console.error('Unexpected error during administrator bootstrap:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

