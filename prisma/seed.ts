import { bootstrapSuperAdmin } from '../scripts/bootstrap-admin';

async function main() {
  console.log('Running database seed routine...');
  await bootstrapSuperAdmin();
}

main().catch((e) => {
  console.error('Seed execution error:', e);
  process.exit(1);
});
