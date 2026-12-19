ARG NODE_IMAGE=node:24-bookworm-slim@sha256:115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8

FROM scratch AS manifests
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/

FROM --platform=$BUILDPLATFORM ${NODE_IMAGE} AS web-build
WORKDIR /app
COPY --from=manifests /app/ ./
RUN --mount=type=cache,target=/root/.npm npm ci --workspace @crm/web --include=dev --no-audit --no-fund
COPY apps/web/ apps/web/
RUN npm run build --workspace @crm/web

FROM nginxinc/nginx-unprivileged:stable-alpine@sha256:f5116ed4606f3eb015dd4a8e28cb9b351476dc0ad4bc6e9f93b19cec130cdf03 AS web
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=web-build /app/apps/web/dist/ /srv/
EXPOSE 8080

FROM ${NODE_IMAGE} AS backend
WORKDIR /app
COPY --from=manifests /app/ ./
RUN --mount=type=cache,target=/root/.npm npm ci --workspace @crm/api --include=dev --no-audit --no-fund
COPY apps/api/ apps/api/
RUN install -d -o node -g node -m 0700 /app/apps/api/output
ENV NODE_ENV=production GRAPHILE_ENV=production
USER node
CMD ["node", "node_modules/.bin/felix", "start"]
