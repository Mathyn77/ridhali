import { prisma } from '../src/lib/prisma';
import { hashPassword } from '../src/lib/auth';

async function main() {
  console.log('=== RIDHALI INITIAL ADMINISTRATOR SETUP ===\n');

  const dbUrl = process.env.DATABASE_URL || '';
  if (!dbUrl || dbUrl.includes('USER:PASSWORD@HOST')) {
    console.log('❌ Database is not configured.');
    console.log('Please configure DATABASE_URL in .env.');
    process.exit(1);
  }

  console.log(`Testing connection to database (${dbUrl.startsWith('file:') ? 'Local SQLite' : 'PostgreSQL'})...`);
  try {
    await prisma.$queryRaw`SELECT 1`;
    console.log('✅ PostgreSQL connection verified successfully.\n');
  } catch (err: unknown) {
    const error = err as Error;
    console.log('❌ Unable to connect to PostgreSQL database.');
    console.log(`Error: ${error.message}\n`);
    console.log('Please ensure the PostgreSQL server is running and accessible.');
    process.exit(1);
  }

  // Check if initial administrator exists
  console.log('Checking for existing administrator account...');
  const existingUser = await prisma.user.findFirst({
    where: {
      OR: [
        { email: 'ridhali@ridhali.mv' },
        { name: 'ridhali' },
      ],
    },
  });

  if (existingUser) {
    console.log(`ℹ️ Initial administrator already exists (ID: ${existingUser.id}, Username: ${existingUser.name}, Role: ${existingUser.role}).`);
    console.log('No duplicate account created.');
    return;
  }

  // Create initial administrator
  console.log('Creating initial administrator account: "ridhali"...');
  const passwordHash = await hashPassword('ridhali#36');

  const admin = await prisma.user.create({
    data: {
      name: 'ridhali',
      nameDv: 'ރިދަލި އެޑްމިން',
      email: 'ridhali@ridhali.mv',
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
  console.log(`   Role:     ${admin.role}`);
  console.log('\nSetup complete.');
}

main()
  .catch((e) => {
    console.error('Unexpected error during initialization:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

