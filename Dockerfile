ARG NODE_IMAGE=node:24-bookworm-slim@sha256:115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8

FROM scratch AS manifests
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/

# The SDK is pinned to a Git commit until the next package release.
# Keep Git and its config out of both runtime images.
FROM ${NODE_IMAGE} AS dependencies
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && git config --global url."https://github.com/".insteadOf ssh://git@github.com/
COPY --from=manifests /app/ ./

FROM dependencies AS web-build
RUN --mount=type=cache,target=/root/.npm npm ci --workspace @crm/web --include=dev --no-audit --no-fund
COPY apps/web/ apps/web/
ARG VITE_FELIX_IDP_ISSUER
ARG VITE_FELIX_IDP_CLIENT_ID
RUN npm run build --workspace @crm/web

FROM nginxinc/nginx-unprivileged:stable-alpine@sha256:f5116ed4606f3eb015dd4a8e28cb9b351476dc0ad4bc6e9f93b19cec130cdf03 AS web
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=web-build /app/apps/web/dist/ /srv/
EXPOSE 8080

FROM dependencies AS backend-deps
RUN --mount=type=cache,target=/root/.npm npm ci --workspace @crm/api --include=dev --no-audit --no-fund

FROM ${NODE_IMAGE} AS backend-base
WORKDIR /app
COPY --from=backend-deps /app/ ./
COPY apps/api/ apps/api/
RUN install -d -o node -g node -m 0700 /app/apps/api/output
ENV NODE_ENV=production GRAPHILE_ENV=production
USER node
CMD ["node", "node_modules/.bin/felix", "start"]

FROM backend-base AS aws-backend
ADD --checksum=sha256:90a6f1a7978a1b1b096dca6c57511ca48d3b8cf052f8e704baf358f34ea2f21b --chmod=0444 https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem /etc/felix/rds.pem

FROM backend-base AS backend
