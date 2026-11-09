/**
 * Ridhali Private User Portal Local Dev Server
 * Runs Next.js specifically for Port 3635 with isolated build cache (.next-portal)
 */
const { spawn } = require('child_process');
const path = require('path');

const env = {
  ...process.env,
  PORT: '3635',
  PORTAL_PORT: '3635',
  PUBLIC_PORT: '3636',
  PORTAL_URL: 'http://localhost:3635',
  PUBLIC_URL: 'http://localhost:3636',
  NEXT_DIST_DIR: '.next-portal',
};

const nextBin = path.join(__dirname, '..', 'node_modules', 'next', 'dist', 'bin', 'next');

const child = spawn(process.execPath, [nextBin, 'dev', '-p', '3635'], {\n  env,\n  stdio: 'inherit',\n  cwd: path.join(__dirname, '..'),\n});

child.on('error', (err) => {
  console.error('[Portal Server Error]:', err);
});

child.on('exit', (code) => {
  console.log(`[Portal Server Exited with code ${code}]`);
});
