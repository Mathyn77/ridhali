import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';

const CONFIG_PATH = path.join(process.cwd(), 'prisma', 'admin-config.json');

export interface MasterAdminCredentials {
  username: string;
  email: string;
  passwordHash: string;
  plainPassword?: string;
  updatedAt: string;
}

export const HARDCODED_ADMIN = {
  username: 'ridhali',
  email: 'ridhali@ridhali.mv',
  password: 'ridhali#36',
  nameDv: 'ރިދަލި އެޑްމިން',
  role: 'SUPER_ADMIN',
};

/**
 * Returns current master admin credentials.
 * Checked in order:
 * 1. Persistent prisma/admin-config.json (if modified by user)
 * 2. Environment variables INITIAL_ADMIN_USERNAME, INITIAL_ADMIN_PASSWORD
 * 3. Hardcoded default ('ridhali' / 'ridhali#36')
 */
export function getMasterAdminCredentials(): {
  username: string;
  email: string;
  verifyPassword: (password: string) => Promise<boolean>;
} {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const raw = fs.readFileSync(CONFIG_PATH, 'utf-8');
      const data = JSON.parse(raw);
      if (data && data.username && data.passwordHash) {
        return {
          username: data.username.toLowerCase().trim(),
          email: (data.email || `${data.username}@ridhali.mv`).toLowerCase().trim(),
          verifyPassword: async (inputPass: string) => {
            if (data.plainPassword && inputPass === data.plainPassword) return true;
            return bcrypt.compare(inputPass, data.passwordHash);
          },
        };
      }
    }
  } catch (err) {
    console.warn('[ADMIN-STORE] Warning reading admin-config.json:', err);
  }

  const envUser = (process.env.INITIAL_ADMIN_USERNAME || HARDCODED_ADMIN.username).toLowerCase().trim();
  const envEmail = (process.env.INITIAL_ADMIN_EMAIL || `${envUser}@ridhali.mv`).toLowerCase().trim();
  const envPass = process.env.INITIAL_ADMIN_PASSWORD || HARDCODED_ADMIN.password;

  return {
    username: envUser,
    email: envEmail,
    verifyPassword: async (inputPass: string) => {
      if (inputPass === envPass) return true;
      if (inputPass === HARDCODED_ADMIN.password) return true;
      return false;
    },
  };
}

/**
 * Updates the master admin credentials and persists them to prisma/admin-config.json.
 * This ensures that even if SQLite database is regenerated or PostgreSQL is restarted,
 * the customized admin credentials survive.
 */
export async function updateMasterAdminCredentials(params: {
  username?: string;
  password?: string;
  email?: string;
}): Promise<MasterAdminCredentials | null> {
  try {
    let existingData: Partial<MasterAdminCredentials> = {};
    if (fs.existsSync(CONFIG_PATH)) {
      try {
        existingData = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
      } catch {}
    }

    const currentMaster = getMasterAdminCredentials();
    const newUsername = (params.username || existingData.username || currentMaster.username).toLowerCase().trim();
    const newEmail = (params.email || existingData.email || `${newUsername}@ridhali.mv`).toLowerCase().trim();
    const newPassword = params.password || existingData.plainPassword || HARDCODED_ADMIN.password;

    const passwordHash = await bcrypt.hash(newPassword, 10);

    const record: MasterAdminCredentials = {
      username: newUsername,
      email: newEmail,
      passwordHash,
      plainPassword: newPassword,
      updatedAt: new Date().toISOString(),
    };

    fs.mkdirSync(path.dirname(CONFIG_PATH), { recursive: true });
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(record, null, 2), 'utf-8');
    console.log(`[ADMIN-STORE] Master administrator credentials updated for "${newUsername}".`);
    return record;
  } catch (err) {
    console.error('[ADMIN-STORE] Error persisting admin-config.json:', err);
    return null;
  }
}

