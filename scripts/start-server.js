const { spawnSync, spawn } = require('child_process');

console.log('----------------------------------------------------');
console.log('   RIDHALI ONLINE MEDIA — CONTAINER RUNTIME INIT    ');
console.log('----------------------------------------------------');

const port = process.env.PORT || '3636';

// 1. Ensure database schema is synchronized
console.log('📦 Step 1: Checking database schema...');
try {
  const pushResult = spawnSync('npx', ['prisma', 'db', 'push', '--skip-generate'], {
    stdio: 'inherit',
    env: process.env,
    shell: true,
  });
  if (pushResult.status === 0) {
    console.log('✅ Database schema verified.');
  } else {
    console.warn('⚠️ Note: prisma db push completed with code ' + pushResult.status);
  }
} catch (err) {
  console.warn('⚠️ Database verification notice:', err.message);
}

// 2. Check initial administrator bootstrap (one-time if no super admin exists)
console.log('👤 Step 2: Checking administrator status...');
try {
  const initResult = spawnSync('node', ['scripts/bootstrap-admin.cjs'], {
    stdio: 'inherit',
    env: process.env,
  });
  if (initResult.status === 0) {
    console.log('✅ Administrator status verified.');
  }
} catch (err) {
  console.warn('⚠️ Administrator verification notice:', err.message);
}

// 3. Launch Next.js production server
console.log(`🌐 Step 3: Starting Next.js application on port ${port}...`);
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
