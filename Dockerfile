# ── Stage 1: build the React client ──────────────────────────────────────────
FROM node:18-alpine AS client-build

WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build
# Output goes to /app/server/public via vite.config.js build.outDir

# ── Stage 2: production server ────────────────────────────────────────────────
FROM node:18-alpine AS server

WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci --omit=dev

COPY server/ ./
# Copy compiled client from stage 1
COPY --from=client-build /app/server/public ./public

# Cloud Run uses PORT env var (default 8080)
ENV PORT=8080

# Ensure uploads directory exists
RUN mkdir -p uploads

EXPOSE 8080

CMD ["node", "src/index.js"]
