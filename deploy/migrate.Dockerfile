# The one-shot migration image (docs/runbook.md, Deploy): applies supabase/migrations
# that the database does not hold yet, with the Supabase CLI the repo pins.
# Build from the repo root:
#   docker build -f deploy/migrate.Dockerfile .
FROM node:24-alpine
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile --filter personal-life-hub
COPY supabase/config.jsonc supabase/
COPY supabase/migrations supabase/migrations
CMD ["sh", "-c", "exec pnpm exec supabase db push --remote=\"$DATABASE_URL\" --yes"]
