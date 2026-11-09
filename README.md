# Ridhali Online Media (ރިދަލި އޮންލައިން މީޑިއާ)

**Ridhali** is a full-stack, bilingual (**English LTR** & **Dhivehi Thaana RTL**) Website Management Platform, Digital News Publication, and Visual Page Builder.

![Ridhali Official Logo](./public/ridhali-logo.png)

---

## Key Capabilities

1. **Website Administration & Dashboard (`/admin`)**
   - Real-time platform metrics, CMS content management, bilingual category management, media asset library, site settings, and security audit logs.
2. **Ridhali Visual Page Builder (`/builder`)**
   - Interactive visual canvas with a full component block library (Hero Banner, Rich Text, Two-Column Split, 3-Card Feature Grid, Key Metrics Bar, Editorial Pull Quote, Visual Media Banner, Call-to-Action Banner).
   - Drag-and-drop layer reordering, style inspector, responsive Desktop/Tablet/Mobile previews, and independent English (LTR) / Dhivehi (RTL) layout envelopes.
3. **Ridhali Media Library (`/admin` -> Media Library)**
   - Drag-and-drop multi-file upload zone, MIME and magic-byte security validation, persistent cloud object storage integration (S3/Cloudflare R2), responsive asset variants, and media picker modal.
4. **Ridhali CMS & Revision Studio (`/editor`)**
   - Side-by-side English (`dir="ltr"`) and Dhivehi Thaana (`dir="rtl"`) composition panes.
   - Editorial lifecycle (`DRAFT`, `REVIEW`, `CHANGES_REQUESTED`, `APPROVED`, `PUBLISHED`, `ARCHIVED`) with versioned revision history and rollback capabilities.
5. **Administrator-Created User Accounts & Granular Permissions (`/admin` -> Users & Permissions)**
   - Role-Based Access Control (`SUPER_ADMIN`, `ADMIN`, `EDITOR`, `AUTHOR`, `MEMBER`) combined with granular privileges.
   - Session revocation, secure password reset initiation, and protection safeguards for the last Super Administrator.
6. **Registered Member Portal (`/portal`)**
   - Dedicated reading room for registered members to access subscriber-exclusive dossiers, manage bookmarks, and download private documents served through authenticated streaming.
7. **Public Bilingual Website (`/`, `/article/[slug]`)**
   - Responsive design modeled after Maldivian digital journalism standards: breaking news ticker, 4-card hero news grid, category sections, numbered trending list, video section, and RTL layout mirroring.

---

## Technology Stack

- **Framework**: Next.js 15 (App Router, Full-Stack TypeScript)
- **Frontend UI**: React 19, Tailwind CSS, Lucide Icons, Native Thaana Typography (`Faruma`, `MV Waheed`, `Noto Sans Thaana`)
- **Database & ORM**: PostgreSQL with Prisma ORM 5.22.0 (migrations managed via `prisma/migrations`)
- **Persistent Storage**: S3-compatible cloud object storage (Cloudflare R2 / AWS S3) with local disk fallback
- **Authentication & Security**: `bcryptjs` (12-round salted hashing), `jose` (HS256 HTTP-Only signed JWT cookies), `zod` validation, and server-side permission checks

---

## Getting Started (Step-by-Step)

### Step 1: Install Dependencies
Install all required Node.js dependencies:
```bash
npm install
```
*(On Windows, you can also run `npm.cmd install`)*

---

### Step 2: Configure Environment Variables
Copy the template configuration file:
```bash
cp .env.example .env
```
Open `.env` in your editor and configure your credentials. Refer to `.env.example` for comprehensive parameter definitions.

Required core parameters:
- `DATABASE_URL`: Your PostgreSQL connection string.
- `JWT_SECRET`: A secure 64-character random string (e.g., generated with `openssl rand -base64 48`).
- `NEXT_PUBLIC_SITE_URL`: Application base URL (e.g., `http://localhost:3636` for local or `https://ridhali.mv` in production).

---

### Step 3: Configure Persistent Media Storage (S3 / Cloudflare R2)
In `.env`, configure your S3-compatible object storage provider:
```env
STORAGE_PROVIDER="s3"
STORAGE_ENDPOINT="https://ACCOUNT_ID.r2.cloudflarestorage.com"
STORAGE_REGION="auto"
STORAGE_BUCKET="ridhali-media"
STORAGE_ACCESS_KEY_ID="your_access_key"
STORAGE_SECRET_ACCESS_KEY="your_secret_key"
STORAGE_PUBLIC_URL="https://media.ridhali.mv"
```
*(If storage credentials are omitted, Ridhali automatically falls back to local disk storage in `public/uploads/` and `storage/private/`).*

---

### Step 4: Faruma Font Asset Setup
To display Dhivehi headings, menus, and body text using the official Faruma font:
1. Place your licensed Faruma font files in:
   - `public/fonts/Faruma.woff2` (Recommended modern web format)
   - `public/fonts/Faruma.woff`
   - `public/fonts/Faruma.ttf`
2. If the font files are not present, Ridhali safely falls back to system Thaana fonts (`Faruma`, `MV Waheed`, `Noto Sans Thaana`).

---

### Step 5: Applying Database Migrations
> **Explanation**: The command below connects to your PostgreSQL database and creates all tables, unique indexes, and foreign keys defined in `prisma/migrations/0_init/migration.sql`. It does NOT insert any test or dummy records. Only run this when you have provided valid database credentials and have authorized database initialization.

```bash
npm run db:migrate
```
*(Equivalent to: `npx.cmd prisma migrate deploy`)*

---

### Step 6: Running the Application Locally
Start the Next.js development server on port **3636**:
```bash
npm run dev
```
Open **`http://localhost:3636`** in your browser.

---

### Step 7: Initial Super Administrator Provisioning
> **Security Rule**: Ridhali does NOT contain default or seeded accounts. Public user registration is disabled.

Once the database migration has been run and you are ready to create your administrator account:
1. Navigate in your browser to: `http://localhost:3636/setup`
2. Enter your chosen Administrator Name, Official Email, and Password (minimum 8 characters).
3. Click **Initialize Ridhali Platform**.
4. Upon creation, `/api/auth/setup` permanently locks itself against further initialization.

---

### Step 8: Production Deployment & Process Management
For comprehensive production deployment instructions (including Docker, Nginx reverse proxy, HTTPS via Let's Encrypt, and PM2 process management), see:
- [`DEPLOYMENT.md`](./DEPLOYMENT.md)

To build and start for production:
```bash
# Compiles optimized production bundles and routes
npm run build

# Starts production server on port 3636
npm run start
```

---

### Step 9: Database & Storage Backup Procedures

#### PostgreSQL Database Backup
> **Explanation**: Creates a compressed, point-in-time snapshot of the Ridhali database.
```bash
pg_dump -U postgres -h localhost -p 5432 -d ridhali -F c -b -v -f "ridhali-backup-$(date +%Y%m%d).dump"
```

#### PostgreSQL Database Restore
> **CAUTION**: Restoring a database snapshot replaces current database records with the contents of the backup file.
```bash
pg_restore -U postgres -h localhost -p 5432 -d ridhali --clean --if-exists "ridhali-backup-20261030.dump"
```

---

## Preserved Legacy SQLite Database
The SQLite database file and schema used during initial offline prototyping are preserved intact:
- Database file: `prisma/dev.db` (0 records; no data migration required)
- Schema backup: `prisma/schema.sqlite.prisma`
