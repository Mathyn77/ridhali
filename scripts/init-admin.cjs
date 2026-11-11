const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = 'file:./dev.db';
}

const prisma = new PrismaClient();

async function main() {
  console.log('=== RIDHALI INITIAL ADMINISTRATOR VERIFICATION ===');

  const targetUsername = (process.env.INITIAL_ADMIN_USERNAME || 'ridhali').toLowerCase().trim();
  const targetEmail = (process.env.INITIAL_ADMIN_EMAIL || `${targetUsername}@ridhali.mv`).toLowerCase().trim();
  const targetPassword = process.env.INITIAL_ADMIN_PASSWORD || 'ridhali#36';
  const shouldReset = process.env.RESET_ADMIN_PASSWORD === 'true';

  try {
    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ email: targetEmail }, { name: targetUsername }],
      },
    });

    if (existing) {
      console.log(`ℹ️ Admin user "${existing.name}" found (ID: ${existing.id}, Role: ${existing.role}).`);
      const valid = await bcrypt.compare(targetPassword, existing.passwordHash);
      console.log(`   Password matches target password: ${valid ? 'YES' : 'NO'}`);

      if (shouldReset || !valid) {
        if (shouldReset) {
          console.log(`🔄 Resetting password for "${existing.name}" to target password...`);
          const hash = await bcrypt.hash(targetPassword, 10);
          await prisma.user.update({
            where: { id: existing.id },
            data: { passwordHash: hash, accountStatus: 'ACTIVE', isActive: true },
          });
          console.log('✅ Admin password updated successfully.');
        } else {
          console.log('💡 Note: Set RESET_ADMIN_PASSWORD=true if you want to force-reset password.');
        }
      }
      return;
    }

    console.log(`Creating initial administrator account: "${targetUsername}"...`);
    const passwordHash = await bcrypt.hash(targetPassword, 10);

    const defaultPermissions = JSON.stringify([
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
    ]);

    const admin = await prisma.user.create({
      data: {
        name: targetUsername,
        nameDv: 'ރިދަލި އެޑްމިން',
        email: targetEmail,
        passwordHash,
        role: 'SUPER_ADMIN',
        granularPermissions: defaultPermissions,
        accountStatus: 'ACTIVE',
        assignedLanguage: 'both',
        isActive: true,
        mustChangePassword: false,
      },
    });

    console.log(`✅ Administrator created: ${admin.name} (${admin.email}) [SUPER_ADMIN]`);
  } catch (err) {
    console.error('❌ Admin setup error:', err.message);
  } finally {
    await prisma.$disconnect();
  }
}

main();

