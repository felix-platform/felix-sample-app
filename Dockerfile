FROM node:24-bookworm-slim@sha256:115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8 AS base
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/

FROM base AS web-build
RUN --mount=type=cache,target=/root/.npm npm ci --workspace @crm/web --include=dev --no-audit --no-fund
COPY apps/web/ apps/web/
RUN npm run build --workspace @crm/web

FROM caddy:2-alpine@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0 AS web
COPY apps/web/Caddyfile /etc/caddy/Caddyfile
COPY --from=web-build /app/apps/web/dist /srv
USER 1000:1000
EXPOSE 8080

FROM base AS backend
RUN --mount=type=cache,target=/root/.npm npm ci --workspace @crm/api --include=dev --no-audit --no-fund
COPY apps/api/ apps/api/
ENV NODE_ENV=production GRAPHILE_ENV=production
USER node
CMD ["node", "node_modules/.bin/felix", "start"]
