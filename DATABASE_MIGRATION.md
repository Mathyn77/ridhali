# Ridhali — Database Architecture & PostgreSQL Migration Guide

This document outlines the database configuration for **Ridhali Online Media**, explaining the temporary local development setup with SQLite and the migration path to production PostgreSQL.

---

## 1. Current Environment Separation

| Environment | Database Engine | Configuration Source | Storage Location / URL | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| **Local Development** | SQLite 3 | `DATABASE_URL` in `.env` | `file:./dev.db` (in `prisma/`) | Fast local development without external dependencies; portal and public site testing. |
| **Production** | PostgreSQL (v14+) | `POSTGRESQL_DATABASE_URL` / Live `DATABASE_URL` | Cloud hosted (Supabase, Neon, AWS RDS, Render, etc.) | Resilient, concurrent production deployment with ACID transactions. |

---

## 2. Preserved Production PostgreSQL Schema

The canonical PostgreSQL schema is preserved at [`prisma/schema.postgresql.prisma`](file:///c:/Users/user/.gemini/antigravity-ide/scratch/Ridhali/prisma/schema.postgresql.prisma):
```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}
```

---

## 3. Database Compatibility & Incompatibility Audit

When transitioning from SQLite to PostgreSQL, review these database-specific behaviors:

1. **Enum Types vs. String Constraints:**
   - Both schemas use string representation for roles (`SUPER_ADMIN`, `ADMIN`, `EDITOR`, `AUTHOR`) and statuses (`DRAFT`, `IN_REVIEW`, `PUBLISHED`, `ARCHIVED`) validated by application layer Zod schemas and TypeScript types.
   - Benefit: This guarantees seamless cross-database compatibility without database-level enum migrations failing on alterations.
2. **Case-Insensitive String Queries:**
   - In SQLite, Prisma supports ASCII case-insensitivity.
   - In PostgreSQL, queries using `mode: 'insensitive'` utilize PostgreSQL's native `ILIKE` or citext indexes.
   - The Ridhali authentication and search queries ([`src/app/api/auth/login/route.ts`](file:///c:/Users/user/.gemini/antigravity-ide/scratch/Ridhali/src/app/api/auth/login/route.ts)) already explicitly pass `mode: 'insensitive'` for cross-compatibility.
3. **Date/Time Storage:**
   - SQLite stores timestamps as UTC milliseconds/ISO strings.
   - PostgreSQL uses native `TIMESTAMP WITH TIME ZONE` (`timestamptz`). Prisma Client handles this conversion transparently.
4. **JSON Serialization:**
   - Granular permissions and Visual Page Builder block state (`builderBlocks`, `builderBlocksDv`) are stored as formatted JSON strings (`@default("[]")`).
   - This approach ensures that block trees migrate without type-casting errors between SQLite text and PostgreSQL JSON columns.

---

## 4. Production Deployment Procedure (Step-by-Step)

When ready to connect and deploy to production PostgreSQL:

### Step 1: Switch Prisma Schema to PostgreSQL
Replace `prisma/schema.prisma` with the preserved PostgreSQL schema:
```powershell
Copy-Item prisma/schema.postgresql.prisma prisma/schema.prisma -Force
```

### Step 2: Configure Production Environment
In your production environment variables (e.g. Vercel, Railway, Docker, or `.env.production`):
```env
DATABASE_URL="postgresql://<user>:<password>@<host>:<port>/<dbname>?sslmode=require&schema=public"
```

### Step 3: Push Schema & Generate Client
```powershell
npx prisma generate
npx prisma db push
```

### Step 4: Seed Initial Super Administrator
Run the initialization script against production:
```powershell
npm run init:admin
```
*(Verifies connection, hashes credentials with bcrypt, and commits the `ridhali` Super Administrator account).*

---

## 5. Security & Isolation Rules
* Never commit production database credentials to Git.
* The local SQLite database (`dev.db`) is ignored by version control and must never be deployed as the live production database.
* The public website ([`http://localhost:3636`](http://localhost:3636)) and the staff portal ([`http://localhost:3635`](http://localhost:3635)) remain isolated regardless of database backend.

