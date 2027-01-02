# Home Assistant add-on with the native runtime.
ARG BUILD_FROM=node:26.15.1-alpine3.24@sha256:dd6f241b9c59c6b93629e3b597f4581a834bce342b9834a68cd6cb264abe113f
ARG ALPINE_BASE=alpine:3.24@sha256:f59abe656b692d901e184be3445e084786602108599d2a51d229c0f5a48c71bf
FROM ${BUILD_FROM} AS builder
RUN npm install --global npm@12.2.3 --no-fund --no-audit --cache /tmp/miao-npm-cache && rm -rf /tmp/miao-npm-cache
WORKDIR /app
COPY package.json package-lock.json ./
COPY vendor/ ./vendor/
COPY experiments/native/compat/ ./experiments/native/compat/
RUN npm ci --legacy-peer-deps --no-fund --no-audit --cache /tmp/miao-npm-cache && rm -rf /tmp/miao-npm-cache
COPY tsconfig*.json vite.config.ts ./
COPY scripts/ ./scripts/
COPY src/ ./src/
RUN npm run build

RUN npm ci --omit=dev --legacy-peer-deps --no-fund --no-audit --cache /tmp/miao-npm-cache \
 && rm -rf /tmp/miao-npm-cache /root/.npm \
 && find /app/node_modules -type f \( -name "*.map" -o -name "*.d.ts" -o -name "*.d.mts" -o -name "*.d.cts" -o -name "*.ts" -o -name "*.md" \) ! -iname "LICENSE*" -delete \
 && find /app/node_modules -type d \( -name "test" -o -name "tests" -o -name "__tests__" -o -name "docs" \) -prune -exec rm -rf {} +

RUN set -eu; apk add --no-cache curl jq; ARCH=$(uname -m); \
     case "${ARCH}" in \
       x86_64) FFMPEG_ASSET=ffmpeg-alpine-x86_64.tar.gz; FFMPEG_SHA256=b29b9d64111410a322e5e5558d1c4f968864ca44630329dc6cd31295997999a3 ;; \
       aarch64) FFMPEG_ASSET=ffmpeg-alpine-aarch64.tar.gz; FFMPEG_SHA256=3ed1724533921b6b54d1fd35802af62abd29e8672e0afb94bb2f8c18158323a3 ;; \
       armv7l) FFMPEG_ASSET=ffmpeg-alpine-arm32v7.tar.gz; FFMPEG_SHA256=7ca3a11389c3f1f06d620a3a1949a5ecfdc16112dd88ba2e7e9cdc8ec278d3af ;; \
       *) echo "Unsupported FFmpeg architecture: ${ARCH}" >&2; exit 1 ;; \
     esac; \
     curl -fL --retry 3 "https://github.com/homebridge/ffmpeg-for-homebridge/releases/download/v2.2.2/${FFMPEG_ASSET}" -o /tmp/ffmpeg-homebridge.tar.gz; \
     echo "${FFMPEG_SHA256}  /tmp/ffmpeg-homebridge.tar.gz" | sha256sum -c -; \
     tar xzf /tmp/ffmpeg-homebridge.tar.gz -C / --no-same-owner; \
     rm -f /tmp/ffmpeg-homebridge.tar.gz; chmod 0755 /usr/local/bin/ffmpeg; \
     jq 'del(.devDependencies, .peerDependencies)' package.json > package.json.tmp && mv package.json.tmp package.json

FROM ${ALPINE_BASE} AS runtime
ENV MATTER_STORAGE_CLEAR=false
LABEL org.opencontainers.image.title="Matter All In One Chrisalvir (MAIOC)" org.opencontainers.image.version="2.7.0" org.opencontainers.image.licenses="Apache-2.0"
# Note: Alpine's ffmpeg package is kept intentionally because ffmpeg-for-homebridge v2.2.2
# ships only /usr/local/bin/ffmpeg and does not include ffprobe (used by stream-validator.ts).
RUN addgroup -g 1000 node && adduser -u 1000 -G node -s /bin/sh -D node \
 && apk add --no-cache libatomic libstdc++ ffmpeg util-linux
COPY --from=builder /usr/local/bin/node /usr/local/bin/node
COPY --from=builder /usr/local/bin/ffmpeg /usr/local/bin/ffmpeg
WORKDIR /app
COPY --from=builder /app/package.json /app/package-lock.json ./
COPY --from=builder /app/vendor/homebridge-hap-nodejs-2.4.0-homekit4k.1-miao.tgz /app/vendor/README.md ./vendor/
COPY --from=builder /app/experiments/native/compat ./experiments/native/compat
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY experiments/native/verify-native-image.mjs experiments/native/native-launch.mjs experiments/native/native-services.mjs experiments/native/native-mcp-service.mjs experiments/native/native-network.mjs experiments/native/storage-migration-preflight.mjs experiments/native/firmware-metadata.mjs experiments/native/platform-runtime.mjs experiments/native/native-lease.mjs experiments/native/runtime-api.mjs experiments/native/runtime-diagnostics.mjs ./
COPY experiments/native/mcp/server.mjs experiments/native/mcp/reader.mjs experiments/native/mcp/tools.mjs experiments/native/mcp/http-gateway.mjs experiments/native/mcp/http-server.mjs ./mcp/
COPY scripts/verify-runtime.mjs ./scripts/verify-runtime.mjs
RUN node verify-native-image.mjs && node scripts/verify-runtime.mjs
COPY run.sh /run.sh
ENTRYPOINT ["sh", "/run.sh"]
