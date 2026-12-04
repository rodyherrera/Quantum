FROM node:24-bookworm-slim AS build

RUN corepack enable && corepack prepare pnpm@10.33.0 --activate

WORKDIR /app

COPY pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages/contracts/package.json packages/contracts/package.json
COPY packages/api/package.json packages/api/package.json
COPY packages/web/package.json packages/web/package.json
RUN pnpm install --frozen-lockfile --filter @quantum/api...

COPY packages/contracts packages/contracts
COPY packages/api packages/api

RUN pnpm --filter @quantum/api build \
    && pnpm --filter @quantum/api deploy --prod --legacy /out \
    && rm -rf /out/dist && cp -r packages/api/dist /out/dist

FROM node:24-bookworm-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends git ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && corepack enable && corepack prepare pnpm@10.33.0 --activate

WORKDIR /app/packages/api
COPY --from=build /out ./

EXPOSE 7080

CMD ["node", "dist/server.js"]
