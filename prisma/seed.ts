import { prisma } from '../src/lib/prisma';
import { hashPassword } from '../src/lib/auth';

async function main() {
  console.log('Seeding initial Ridhali database...');

  const targetUsername = (process.env.INITIAL_ADMIN_USERNAME || 'ridhali').toLowerCase().trim();
  const targetEmail = (process.env.INITIAL_ADMIN_EMAIL || `${targetUsername}@ridhali.mv`).toLowerCase().trim();
  const targetPassword = process.env.INITIAL_ADMIN_PASSWORD || 'ridhali#36';

  const existing = await prisma.user.findFirst({
    where: {
      OR: [{ email: targetEmail }, { name: targetUsername }],
    },
  });

  if (!existing) {
    const passwordHash = await hashPassword(targetPassword);
    await prisma.user.create({
      data: {
        name: targetUsername,
        nameDv: 'ރިދަލި އެޑްމިން',
        email: targetEmail,
        passwordHash,
        role: 'SUPER_ADMIN',
        granularPermissions: JSON.stringify([
          'publish_post',
          'delete_post',
          'create_post',
          'edit_post',
          'manage_users',
          'manage_roles',
          'manage_media',
          'manage_settings',
          'view_analytics',
          'moderate_comments',
          'review_content',
          'manage_builder',
          'view_dashboard',
        ]),
        accountStatus: 'ACTIVE',
        assignedLanguage: 'both',
        isActive: true,
        mustChangePassword: false,
      },
    });
    console.log(`Created default Super Admin: ${targetUsername} (${targetEmail})`);
  } else {
    console.log(`Admin user ${existing.name} already exists.`);
  }
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

