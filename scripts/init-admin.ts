import { bootstrapSuperAdmin } from './bootstrap-admin';

bootstrapSuperAdmin()
  .catch((e) => {
    console.error('Bootstrap error:', e);
    process.exit(1);
  });
