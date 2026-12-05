# Build de produção: install com cache de layer do Bun, runtime sem devDependencies. API e worker usam a mesma imagem
# (no Dokploy, dois serviços: `bun src/server.ts` e `bun src/worker.ts`).
FROM oven/bun:1-alpine AS base
WORKDIR /app

FROM base AS deps
COPY package.json bun.lock* ./
RUN --mount=type=cache,target=/root/.bun/install/cache bun install --frozen-lockfile --production

FROM base AS runtime
ENV NODE_ENV=production
# pg_dump, pg_restore e psql para o backup do sistema (/system, ADR-0019); a versão acompanha o postgres:18 do compose
RUN apk add --no-cache postgresql18-client
COPY --from=deps /app/node_modules ./node_modules
COPY . .
EXPOSE 3333
USER bun
CMD ["bun", "run", "src/server.ts"]
