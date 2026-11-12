# ==============================================================================
# Multi-stage production Dockerfile for Ridhali Online Media on Node 22 Alpine
# ==============================================================================
FROM node:22-alpine AS base

# Install OpenSSL and libc6-compat for Prisma binary engine compatibility on Alpine
RUN apk add --no-cache libc6-compat openssl

WORKDIR /app

# Dependencies Stage
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

# Builder Stage
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production
# Dummy connection string for build-time code compilation
ENV DATABASE_URL="file:./build-dummy.db"

# Generate Prisma Client (native + linux-musl-openssl-3.0.x)
RUN npx prisma generate

# Build Next.js production bundles
RUN npm run build

# Production Runner Stage
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3636

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# Create persistent storage directories and assign ownership to non-root user
RUN mkdir -p /app/prisma /app/public/uploads && chown -R nextjs:nodejs /app

# Copy build artifacts and dependencies with appropriate ownership
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/scripts ./scripts
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json

# Declare volumes for persistent database storage and media uploads
VOLUME ["/app/prisma", "/app/public/uploads"]

USER nextjs

EXPOSE 3636

# Start server through production initialization orchestrator
CMD ["node", "scripts/start-server.js"]
