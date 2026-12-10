#!/bin/sh
set -e

# Ensure persistent volume directories exist and are writable by the non-root nextjs user
mkdir -p /app/data /app/prisma /app/public/uploads/public /app/storage/private

# Preserve any existing SQLite DB from earlier ridhali_data mounts (/app/prisma -> /app/data)
if [ ! -f /app/data/ridhali.db ] && [ -f /app/data/dev.db ]; then
  mv /app/data/dev.db /app/data/ridhali.db
fi

chown -R nextjs:nodejs /app/data /app/prisma /app/public/uploads /app/storage

# Drop privileges to non-root user and run the server bootstrap orchestrator
exec su-exec nextjs:nodejs node /app/scripts/start-server.js
