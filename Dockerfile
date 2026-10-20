# Single image: the Express booking API (booking-api/) also serves the static website.
# Runs as the non-root `node` user; only an explicit allowlist of site files is copied in.
FROM node:24-alpine
WORKDIR /app
# NODE_ENV=production switches on the startup config enforcement (booking-api/config.js).
# DB_PATH puts the bookings database on the /data volume so it survives container recreate.
ENV NODE_ENV=production STATIC_DIR=/app/public PORT=3000 DB_PATH=/data/bookings.db

# Dependencies install as root, before USER node.
COPY --chown=node:node booking-api/package.json booking-api/package-lock.json ./
RUN npm ci --omit=dev
COPY --chown=node:node booking-api/ ./

# Static site allowlist. Phase 4 adds a COPY line for sitemap.xml when the file exists.
COPY --chown=node:node *.html favicon.svg robots.txt /app/public/
COPY --chown=node:node css/ /app/public/css/
COPY --chown=node:node js/ /app/public/js/
COPY --chown=node:node images/ /app/public/images/

# Created before VOLUME so a new named volume inherits node ownership.
RUN mkdir -p /data && chown -R node:node /app /data
VOLUME /data
EXPOSE 3000
USER node
CMD ["node", "server.js"]
