# Stage 1: Build core, web PWA, and bundled API
FROM node:22-bookworm-slim AS builder

RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json* tsconfig.base.json ./
COPY packages/core/package.json packages/core/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/

RUN npm ci || npm install

COPY packages/core packages/core
COPY apps/api apps/api
COPY apps/web apps/web

RUN npm run build

# Stage 2: Production runtime dependencies only (for native addons better-sqlite3 & argon2)
FROM node:22-bookworm-slim AS prod-deps

RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json package-lock.json* ./
COPY packages/core/package.json packages/core/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/

RUN npm install --omit=dev --workspace @bellflow/api --workspace @bellflow/core

# Stage 3: Minimal hardened non-root runtime image
FROM node:22-bookworm-slim AS runtime

RUN apt-get update && apt-get install -y --no-install-recommends sqlite3 \
  && rm -rf /var/lib/apt/lists/* \
  && groupadd -g 1001 bellflow \
  && useradd -u 1001 -g bellflow -s /usr/sbin/nologin -M bellflow

WORKDIR /app

COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=builder /app/apps/api/dist/server.mjs ./server.mjs
COPY --from=builder /app/apps/web/dist ./public

RUN mkdir -p /data && chown -R 1001:1001 /app /data && chmod 700 /data

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    DATA_DIR=/data \
    STATIC_DIR=/app/public \
    TRUST_PROXY_HOPS=1

USER 1001:1001

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.mjs"]
