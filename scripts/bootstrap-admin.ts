import { prisma } from '../src/lib/prisma';
import { hashPassword } from '../src/lib/auth';
import { ALL_PERMISSIONS } from '../src/lib/permissions';
import * as readline from 'readline';

async function promptUser(questionText: string, hideInput = false): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(questionText, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

export async function bootstrapSuperAdmin() {
  console.log('--- Ridhali CMS: Administrator Bootstrap Verification ---');

  // Verify database connectivity
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Unknown database error';
    console.error('❌ [BOOTSTRAP] Database is currently unreachable:', errorMsg);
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

  // Attempt to read from environment variables
  let email = (process.env.INITIAL_ADMIN_EMAIL || '').toLowerCase().trim();
  let username = (process.env.INITIAL_ADMIN_USERNAME || '').toLowerCase().trim();
  let password = process.env.INITIAL_ADMIN_PASSWORD || '';
  const nameDv = process.env.INITIAL_ADMIN_NAME_DV || 'ރިދަލި އެޑްމިން';

  // If environment variables are missing and script is run in an interactive terminal, prompt operator
  const isInteractive = Boolean(process.stdin.isTTY && !process.env.CI);
  if ((!email || !password) && isInteractive) {
    console.log('\nNo Super Administrator account found. Please provide initial setup credentials:');
    if (!email) {
      email = (await promptUser('Enter Super Admin Email: ')).toLowerCase().trim();
    }
    if (!username) {
      username = (await promptUser('Enter Super Admin Username: ')).toLowerCase().trim();
    }
    if (!password) {
      password = await promptUser('Enter Super Admin Password (min 8 characters): ');
    }
  }

  if (!email || !password) {
    console.log('ℹ️ [BOOTSTRAP] Initial admin credentials not provided via environment.');
    console.log('   To initialize an administrator, set INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_PASSWORD');
    console.log('   or run: npm run bootstrap:admin');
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
  const passwordHash = await hashPassword(password);
  const permissionsList = JSON.stringify(ALL_PERMISSIONS.map((p) => p.key));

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

if (require.main === module) {
  bootstrapSuperAdmin()
    .catch((err) => {
      console.error('Unexpected error during administrator bootstrap:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

