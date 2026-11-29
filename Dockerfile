# Multi-stage Dockerfile for DICHO
# Stage 1: Build the React + TypeScript frontend
FROM node:22-bookworm-slim AS client-builder

WORKDIR /app/client

# Copy client manifests and install dependencies
COPY client/package*.json ./
RUN npm ci

# Copy client source and build
COPY client/ ./
RUN npm run build

# Stage 2: Production Server Runner
FROM node:22-bookworm-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV DATA_DIR=/app/server/data

# Copy root manifest and install production dependencies (with build tools for better-sqlite3 native compilation)
COPY package*.json ./
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    make \
    g++ \
  && npm ci --omit=dev \
  && apt-get purge -y --auto-remove python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

# Copy server code
COPY server/ ./server/

# Copy built frontend from Stage 1
COPY --from=client-builder /app/client/dist ./client/dist

# Ensure SQLite data directory exists
RUN mkdir -p /app/server/data

# Expose web application port
EXPOSE 3000

# Healthcheck
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD node -e "fetch('http://localhost:' + (process.env.PORT || 3000) + '/api/health').then(r => r.ok ? process.exit(0) : process.exit(1)).catch(() => process.exit(1))"

# Start DICHO unified platform
CMD ["node", "server/src/server.js"]
