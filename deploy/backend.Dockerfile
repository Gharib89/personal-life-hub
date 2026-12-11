# The backend image (docs/runbook.md, Deploy). Build from the repo root:
#   docker build -f deploy/backend.Dockerfile .
# Node runs the TypeScript sources directly, as `pnpm --filter @hub/backend start` does.
FROM node:24-alpine
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/backend/package.json apps/backend/
RUN pnpm install --frozen-lockfile --prod --filter @hub/backend
COPY apps/backend/src apps/backend/src
WORKDIR /app/apps/backend
# The node user ships in the node base image, so the name resolves inside the container.
# hadolint ignore=DL3066
USER node
ENV NODE_ENV=production
CMD ["node", "src/main.ts"]
