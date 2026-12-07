# The web image (docs/runbook.md, Deploy): the Expo web export served by Caddy.
# The EXPO_PUBLIC_ values are compiled into the bundle, so they are build arguments.
# Build from the repo root:
#   docker build -f deploy/web.Dockerfile --build-arg EXPO_PUBLIC_SUPABASE_URL=... .
FROM node:24-alpine AS build
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/app/package.json apps/app/
RUN pnpm install --frozen-lockfile --filter @hub/app
COPY apps/app apps/app
ARG EXPO_PUBLIC_SUPABASE_URL
ARG EXPO_PUBLIC_SUPABASE_KEY
ARG EXPO_PUBLIC_POWERSYNC_URL
ARG EXPO_PUBLIC_BACKEND_URL
WORKDIR /app/apps/app
RUN pnpm exec expo export --platform web

FROM caddy:2-alpine
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/apps/app/dist /srv
