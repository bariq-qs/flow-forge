FROM node:20-alpine AS base
RUN npm install -g pnpm@9.8.0
WORKDIR /app

# ── deps (all — includes tsx needed by migrate stage) ─────────────────────────
FROM base AS deps
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

# ── build ─────────────────────────────────────────────────────────────────────
FROM deps AS build
COPY tsconfig.json knexfile.ts ./
COPY src ./src
RUN pnpm build

# ── migrate ───────────────────────────────────────────────────────────────────
# Uses NODE_ENV=development so knexfile picks the config that has no SSL and
# includes the seeds directory. tsx/cjs is the require hook that lets Node load
# the TypeScript knexfile without compiling it first.
FROM deps AS migrate
COPY knexfile.ts ./
COPY src/models/migrations ./src/models/migrations
COPY src/models/seeds ./src/models/seeds

ENV NODE_ENV=development
ENV DB_HOST=localhost
ENV DB_PORT=5432
ENV DB_NAME=flowforge
ENV DB_USER=postgres
ENV DB_PASSWORD=postgres

CMD ["sh", "-c", \
  "node -r tsx/cjs node_modules/.bin/knex --knexfile knexfile.ts migrate:latest && \
   node -r tsx/cjs node_modules/.bin/knex --knexfile knexfile.ts seed:run"]

# ── production ────────────────────────────────────────────────────────────────
FROM node:20-alpine AS production
RUN npm install -g pnpm@9.8.0
WORKDIR /app

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --prod

COPY --from=build /app/dist ./dist

# Default env values — all overridable at runtime via docker-compose environment:
ENV NODE_ENV=production
ENV PORT=3000
ENV DB_HOST=localhost
ENV DB_PORT=5432
ENV DB_NAME=flowforge
ENV DB_USER=postgres
ENV DB_PASSWORD=postgres
ENV REDIS_HOST=localhost
ENV REDIS_PORT=6379
ENV REDIS_PASSWORD=
ENV JWT_SECRET=change-me-in-production
ENV JWT_EXPIRES_IN=7d
ENV CORS_ORIGIN=http://localhost
ENV LOG_LEVEL=info
ENV LOG_DIR=logs

EXPOSE 3000
CMD ["node", "dist/main.js"]
