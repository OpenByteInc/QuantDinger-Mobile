# QuantDinger Mobile web image published to GHCR.
#
# The Vite build runs once on the native builder platform. The generated
# static assets are architecture-neutral, so the nginx stage can publish a
# cheap multi-arch image for linux/amd64 and linux/arm64.

ARG NODE_IMAGE=node:22.23.4-alpine3.24
ARG NGINX_IMAGE=nginx:1.30.6-alpine3.24-slim

FROM --platform=$BUILDPLATFORM ${NODE_IMAGE} AS builder
ARG APP_VERSION=""
ARG GIT_TAG=""
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN npm install --global pnpm@11.19.0 --no-audit --no-fund \
    && pnpm install --frozen-lockfile

COPY . .
RUN APP_VERSION="$APP_VERSION" GIT_TAG="$GIT_TAG" pnpm run build

FROM ${NGINX_IMAGE}

RUN sed -i -E 's/worker_connections[[:space:]]+[0-9]+;/worker_connections  32768;/' /etc/nginx/nginx.conf \
    && grep -q 'worker_connections  32768;' /etc/nginx/nginx.conf

RUN apk upgrade --no-cache \
    && apk add --no-cache curl

ENV NGINX_ENVSUBST_FILTER=BACKEND_URL \
    BACKEND_URL=http://backend:5000

COPY deploy/nginx-mobile.conf /etc/nginx/templates/default.conf.template
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD curl -fsS http://127.0.0.1/health >/dev/null || exit 1

CMD ["nginx", "-g", "daemon off;"]
