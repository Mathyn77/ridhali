import { prisma } from '../src/lib/prisma';
import { hashPassword, verifyPassword } from '../src/lib/auth';

async function main() {
  console.log('=== RIDHALI INITIAL ADMINISTRATOR SETUP ===\n');

  const dbUrl = process.env.DATABASE_URL || '';
  if (!dbUrl || dbUrl.includes('USER:PASSWORD@HOST')) {
    console.log('❌ Database is not configured.');
    console.log('Please configure DATABASE_URL in .env.');
    process.exit(1);
  }

  const isSqlite = dbUrl.startsWith('file:');
  console.log(`Connecting to database (${isSqlite ? 'SQLite' : 'PostgreSQL'})...`);

  try {
    await prisma.$queryRaw`SELECT 1`;
    console.log('✅ Database connection verified successfully.\n');
  } catch (err: unknown) {
    const error = err as Error;
    console.log('❌ Unable to connect to database.');
    console.log(`Error: ${error.message}\n`);
    process.exit(1);
  }

  const targetUsername = (process.env.INITIAL_ADMIN_USERNAME || 'ridhali').toLowerCase().trim();
  const targetEmail = (process.env.INITIAL_ADMIN_EMAIL || `${targetUsername}@ridhali.mv`).toLowerCase().trim();
  const targetPassword = process.env.INITIAL_ADMIN_PASSWORD || 'ridhali#36';
  const shouldResetPassword = process.env.RESET_ADMIN_PASSWORD === 'true';

  // Check if initial administrator exists
  console.log(`Checking for administrator account "${targetUsername}" (${targetEmail})...`);
  const existingUser = await prisma.user.findFirst({
    where: {
      OR: [
        { email: targetEmail },
        { name: targetUsername },
      ],
    },
  });

  if (existingUser) {
    console.log(`ℹ️ Administrator account already exists:`);
    console.log(`   User ID:  ${existingUser.id}`);
    console.log(`   Username: ${existingUser.name}`);
    console.log(`   Email:    ${existingUser.email}`);
    console.log(`   Role:     ${existingUser.role}`);

    const isCurrentPasswordValid = await verifyPassword(targetPassword, existingUser.passwordHash);
    console.log(`   Password verified: ${isCurrentPasswordValid ? 'YES' : 'NO'}`);

    if (shouldResetPassword || !isCurrentPasswordValid) {
      if (shouldResetPassword) {
        console.log(`🔄 RESET_ADMIN_PASSWORD requested. Resetting password for "${existingUser.name}"...`);
        const newHash = await hashPassword(targetPassword);
        await prisma.user.update({
          where: { id: existingUser.id },
          data: {
            passwordHash: newHash,
            accountStatus: 'ACTIVE',
            isActive: true,
          },
        });
        console.log(`✅ Administrator password reset successfully to: "${targetPassword}"`);
      } else {
        console.log(`💡 Note: Current password in database differs from default "${targetPassword}". Set RESET_ADMIN_PASSWORD=true to reset if forgotten.`);
      }
    }
    return;
  }

  // Create initial administrator
  console.log(`Creating initial administrator account: "${targetUsername}"...`);
  const passwordHash = await hashPassword(targetPassword);

  const admin = await prisma.user.create({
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

  console.log('✅ Initial administrator created successfully:');
  console.log(`   User ID:  ${admin.id}`);
  console.log(`   Username: ${admin.name}`);
  console.log(`   Email:    ${admin.email}`);
  console.log(`   Password: ${targetPassword}`);
  console.log(`   Role:     ${admin.role}`);
  console.log('\nInitial setup complete.');
}

main()
  .catch((e) => {
    console.error('Unexpected error during initialization:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
