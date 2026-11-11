const { spawnSync, spawn } = require('child_process');

console.log('----------------------------------------------------');
console.log('   RIDHALI ONLINE MEDIA — CONTAINER RUNTIME INIT    ');
console.log('----------------------------------------------------');

if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = 'file:./dev.db';
}

const port = process.env.PORT || '3636';

// 1. Ensure database schema is synchronized
console.log('📦 Step 1: Checking and applying database schema...');
try {
  const pushResult = spawnSync('npx', ['prisma', 'db', 'push', '--skip-generate'], {
    stdio: 'inherit',
    env: process.env,
    shell: true,
  });
  if (pushResult.status === 0) {
    console.log('✅ Database schema synchronized.');
  } else {
    console.warn('⚠️ Warning: prisma db push returned exit code ' + pushResult.status);
  }
} catch (err) {
  console.warn('⚠️ Database sync warning:', err.message);
}

// 2. Ensure initial administrator exists
console.log('👤 Step 2: Checking initial administrator account...');
try {
  const initResult = spawnSync('node', ['scripts/init-admin.cjs'], {
    stdio: 'inherit',
    env: process.env,
  });
  if (initResult.status === 0) {
    console.log('✅ Administrator account ready.');
  }
} catch (err) {
  console.warn('⚠️ Admin init warning:', err.message);
}

// 3. Launch Next.js production server
console.log(`🌐 Step 3: Starting Next.js server on port ${port}...`);
const server = spawn('npx', ['next', 'start', '-p', port], {
  stdio: 'inherit',
  env: process.env,
  shell: true,
});

server.on('exit', (code, signal) => {
  if (signal) {
    console.log(`Server stopped by signal ${signal}`);
  }
  process.exit(code || 0);
});

process.on('SIGTERM', () => {
  server.kill('SIGTERM');
});
process.on('SIGINT', () => {
  server.kill('SIGINT');
});
