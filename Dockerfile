# syntax=docker/dockerfile:1

FROM oven/bun:1.4.5 AS base
WORKDIR /app

FROM base AS deps
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

FROM base AS build
COPY --from=deps /app ./
COPY . .
RUN bun run build
COPY server.ts ./

FROM oven/bun:1.4.5 AS production-deps
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production

FROM oven/bun:1.4.5 AS production
ENV NODE_ENV=production
ENV PORT=3000
WORKDIR /app
COPY --from=production-deps /app/node_modules ./node_modules
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/bun.lock ./bun.lock
COPY --from=build /app/server ./server
COPY --from=build /app/src ./src
COPY --from=build /app/dist ./dist
COPY --from=build /app/server.ts ./server.ts
RUN chown -R bun:bun /app
USER bun
EXPOSE 3000
CMD ["bun", "server.ts"]
