# syntax=docker/dockerfile:1
# Targets:
#   dev     - hot-reload development server (used by docker-compose.yml; default target)
#   tools   - full toolchain image for one-off jobs: seeding, admin promotion (used by docker-compose.prod.yml)
#   runner  - minimal production image running `next start` as a non-root user
ARG NODE_VERSION=22

FROM node:${NODE_VERSION}-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# ---- all dependencies (for dev, build and tools)
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# ---- production-only dependencies
FROM base AS prod-deps
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

# ---- build
FROM deps AS builder
COPY . .
ENV NODE_ENV=production
RUN npm run build

# ---- tools: build output + dev dependencies + sources (tsx scripts, drizzle-kit)
FROM builder AS tools
ENV NODE_ENV=production
USER node
CMD ["npm", "run", "db:seed"]

# ---- production runtime
FROM base AS runner
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/.next ./.next
COPY --chown=node:node package.json next.config.mjs ./
COPY --chown=node:node drizzle ./drizzle
COPY --chown=node:node scripts/migrate.mjs ./scripts/migrate.mjs
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "node_modules/next/dist/bin/next", "start", "-H", "0.0.0.0", "-p", "3000"]

# ---- development (kept last so the default `docker build` target is unchanged for the dev compose file)
FROM deps AS dev
COPY . .
RUN chmod +x /app/docker/start.sh
EXPOSE 3000
CMD ["sh", "/app/docker/start.sh"]
