# Ridhali Online Media — Production Deployment & Operations Guide

This guide provides end-to-end, beginner-friendly operational documentation for deploying, securing, and maintaining **Ridhali Online Media** in a production environment.

---

## 1. System Requirements & Hosting Architecture

Ridhali is built with **Next.js 15 (App Router)** and **Prisma ORM 5.22.0**. It can be deployed on any standard cloud provider or Linux Virtual Private Server (VPS).

### Recommended Minimum Server Specifications (VPS / Cloud Compute)
- **Operating System**: Ubuntu 22.04 LTS / 24.04 LTS, Debian 12, or AlmaLinux 9
- **CPU**: 2 Cores (minimum 1 Core)
- **RAM**: 2 GB (minimum 1 GB with swap)
- **Disk**: 20 GB SSD
- **Runtime**: Node.js `20.x` or `22.x` (LTS)

### Supported Deployment Targets
1. **Containerized (Docker / Kubernetes / AWS ECS / Google Cloud Run)**: Production container image with multi-stage build.
2. **Traditional Linux VPS (Ubuntu / Debian with PM2 & Nginx)**: Dedicated server or cloud droplet.
3. **Managed Next.js Hosting (Vercel / AWS Amplify)**: Serverless Next.js runtime paired with managed PostgreSQL and S3/R2 storage.

---

## 2. External Services to Configure (Prior to Deployment)

Before taking the application live, configure the following external services:

| Service | Recommended Providers | Purpose in Ridhali |
|---|---|---|
| **Database** | Managed PostgreSQL (Neon, Supabase, AWS RDS, GCP Cloud SQL) or self-hosted PostgreSQL 15/16 | Primary application data, CMS articles, bilingual translations, RBAC permissions, audit logs. |
| **Object Storage** | Cloudflare R2 (recommended for zero egress fees), AWS S3, or Supabase Storage | Persistent storage for public news images and private member documents. |
| **Domain & DNS** | Cloudflare, Namecheap, Route 53, or local registrar | Points your official domain (`ridhali.mv`) to your server IP. |
| **SSL / HTTPS** | Let's Encrypt (Certbot) or Cloudflare Flexible/Full SSL | Encrypts traffic and secures HTTP-only JWT cookies. |
| **Transactional Email** | Amazon SES, SendGrid, Mailgun, or Postmark | Delivers password reset tokens and security alerts. |

---

## 3. Environment Variable Configuration

Create a production `.env` file on your server by copying `.env.example`:

```bash
cp .env.example .env
```

Open `.env` in your text editor and configure the following parameters:

### A. Database Connection
```env
DATABASE_URL="postgresql://<USER>:<PASSWORD>@<HOST>:5432/<DATABASE>?schema=public&sslmode=require&connection_limit=10"
```
- Replace `<USER>`, `<PASSWORD>`, `<HOST>`, and `<DATABASE>` with credentials obtained from your PostgreSQL provider.
- If your password contains special characters (`@`, `:`, `#`, `/`), percent-encode them.

### B. Security & Sessions
Generate a 64-character cryptographic key for session signing:
```bash
openssl rand -base64 48
```
Paste the generated output into `.env`:
```env
JWT_SECRET="<YOUR_GENERATED_SECRET_KEY>"
SESSION_EXPIRY_DAYS="7"
```

### C. Canonical Domain
```env
NEXT_PUBLIC_SITE_URL="https://ridhali.mv"
```

### D. Persistent S3 / Cloudflare R2 Object Storage
```env
STORAGE_PROVIDER="s3"
STORAGE_ENDPOINT="https://<ACCOUNT_ID>.r2.cloudflarestorage.com"
STORAGE_REGION="auto"
STORAGE_BUCKET="ridhali-media"
STORAGE_ACCESS_KEY_ID="<YOUR_R2_OR_S3_KEY_ID>"
STORAGE_SECRET_ACCESS_KEY="<YOUR_R2_OR_S3_SECRET_KEY>"
STORAGE_PUBLIC_URL="https://media.ridhali.mv"
STORAGE_FORCE_PATH_STYLE="false"
```
> **Security Note**: Storage access keys are strictly read server-side. Private member documents are served through `/api/media/deliver` only after verifying user session permissions.

---

## 4. Faruma Dhivehi Font Asset Setup

To ensure Dhivehi headings, menus, and articles render with Faruma typography:

1. Obtain the official `Faruma` font files from your licensed font archive.
2. Place the font files into the following directory on the server:
   - `public/fonts/Faruma.woff2` (Recommended modern web format)
   - `public/fonts/Faruma.woff`
   - `public/fonts/Faruma.ttf`
3. Ridhali's CSS automatically registers `@font-face` for this path with fallbacks to system Thaana fonts (`Faruma`, `MV Waheed`, `Noto Sans Thaana`).

---

## 5. Database Migration Execution

> **Important**: This step connects to your configured PostgreSQL database and creates all tables, constraints, foreign keys, and indexes. Only run this after you have supplied valid database credentials and intend to initialize the database.

Apply the prepared PostgreSQL migration:
```bash
npm run db:migrate
```
*(Equivalent to: `npx prisma migrate deploy`)*

This reads the pre-compiled SQL DDL from `prisma/migrations/0_init/migration.sql` and builds the complete schema without altering or inventing data.

---

## 6. Building and Starting the Application

### Step 1: Install Production Dependencies
```bash
npm install --omit=dev
```

### Step 2: Compile Production Assets
```bash
npm run build
```
*(Runs `prisma generate` and `next build` to optimize pages, CSS, and routes).*

### Step 3: Process Management with PM2
Install PM2 globally to ensure the application automatically restarts on server reboots or unexpected process termination:
```bash
npm install -g pm2
```

Start the application with PM2:
```bash
pm2 start npm --name "ridhali" -- run start
pm2 save
pm2 startup
```

---

## 7. Nginx Reverse Proxy & HTTPS (Let's Encrypt)

Configure Nginx to route incoming HTTPS traffic on port 80/443 to the Ridhali Node.js process running on port `3636`.

### Nginx Virtual Host Configuration (`/etc/nginx/sites-available/ridhali`)
```nginx
server {
    server_name ridhali.mv www.ridhali.mv;

    client_max_body_size 20M;

    location / {
        proxy_pass http://127.0.0.1:3636;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

Enable the configuration and reload Nginx:
```bash
sudo ln -s /etc/nginx/sites-available/ridhali /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

Obtain a free SSL Certificate via Certbot:
```bash
sudo certbot --nginx -d ridhali.mv -d www.ridhali.mv
```

---

## 8. Initial Administrator Provisioning

> **Security Rule**: Ridhali does NOT create default or seeded admin accounts.

Once your production server is live and you are ready to create the primary administrator:
1. Navigate in your browser to: `https://ridhali.mv/setup`
2. Enter your chosen Administrator Name, Official Email, and Strong Password (minimum 8 characters).
3. Click **Initialize Ridhali Platform**.
4. Once created, the `/api/auth/setup` route permanently locks itself against further initialization, and all subsequent accounts must be manually provisioned inside the Administrator Dashboard (`/admin`).

---

## 9. Backup and Recovery Procedures

### A. PostgreSQL Database Backups
Schedule daily automated database dumps using `pg_dump`:

```bash
# Explanation: Creates a compressed, consistent snapshot of the Ridhali database.
pg_dump -U <USER> -h <HOST> -p 5432 -d <DATABASE> -F c -b -v -f "/var/backups/ridhali-db-$(date +%Y%m%d_%H%M%S).dump"
```

To restore from a backup:
```bash
# CAUTION: This command restores database tables from a backup file.
pg_restore -U <USER> -h <HOST> -p 5432 -d <DATABASE> --clean --if-exists "/var/backups/filename.dump"
```

### B. Persistent Media Storage Backups
When using Cloudflare R2 or AWS S3:
1. Enable **Bucket Versioning** in your cloud storage console to protect against accidental file deletions.
2. Configure **Lifecycle Rules** or cross-region replication for disaster recovery.

---

## 10. Operational Health Check & Monitoring

- **Public Site Check**: Visit `https://ridhali.mv/`
- **Application Logs**: View real-time output via `pm2 logs ridhali`
- **Database Status**: Inspect active connections in your PostgreSQL dashboard or via `prisma studio` locally.
- **Sitemap**: Verify generated entries at `https://ridhali.mv/sitemap.xml`

