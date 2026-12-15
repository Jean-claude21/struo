# Struo — one image, every environment (Coolify). The public address, the databases and the secrets
# arrive through environment variables at start, never through this image.
FROM node:22-slim AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/core/package.json packages/core/
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile
COPY tsconfig.base.json ./
COPY packages/core packages/core
COPY apps/web apps/web
COPY scripts scripts
RUN pnpm --filter @struo/web build
# The start script (migrations + server), bundled with its database driver.
RUN pnpm exec esbuild scripts/start.ts --bundle --platform=node --format=esm --target=node22       --external:pg-native --outfile=start.mjs       --banner:js="import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);"
# The daily backup (spec 103), run by a Coolify scheduled task: `node backup.mjs`.
RUN pnpm exec esbuild apps/web/scripts/backup.ts --bundle --platform=node --format=esm --target=node22 --outfile=backup.mjs       --banner:js="import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);"

FROM node:22-slim AS runtime
WORKDIR /app
ARG APP_VERSION=dev
ENV NODE_ENV=production APP_ENV=production APP_VERSION=$APP_VERSION PORT=3000 STORAGE_DIR=/data/storage
# curl: Coolify checks the container's health with it before switching to a new release.
# postgresql-client-17 (PostgreSQL's own repository): pg_dump must match the database's version (17).
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates gnupg \
  && curl -fsSL https://www.postgresql.org/media/keys/ACCC4CF8.asc | gpg --dearmor -o /usr/share/keyrings/pgdg.gpg \
  && echo "deb [signed-by=/usr/share/keyrings/pgdg.gpg] http://apt.postgresql.org/pub/repos/apt $(. /etc/os-release && echo $VERSION_CODENAME)-pgdg main" > /etc/apt/sources.list.d/pgdg.list \
  && apt-get update && apt-get install -y --no-install-recommends postgresql-client-17 \
  && apt-get purge -y gnupg && apt-get autoremove -y && rm -rf /var/lib/apt/lists/*
# The standalone server, plus what the start script needs to migrate before serving.
COPY --from=build /app/apps/web/.output ./.output
COPY --from=build /app/packages/core/db/migrations ./migrations
COPY --from=build /app/start.mjs ./start.mjs
COPY --from=build /app/backup.mjs ./backup.mjs
# The demo company's generated photos (try without an account, spec 042).
COPY --from=build /app/apps/web/scripts/demo ./demo-assets
RUN mkdir -p /data/storage /data/backups && chown -R node:node /app /data
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "start.mjs"]
