# Unified 100% Pure GCP Cloud Run Container (Frontend static export + Hono/ADK API + SQLite FTS5)
# Build from repository root:
#   docker build -t nutrimm .

FROM node:22-slim AS web-builder
WORKDIR /workspace

COPY package.json package-lock.json* ./
RUN npm ci

COPY next.config.ts tsconfig.json tailwind.config.ts postcss.config.mjs components.json ./
COPY shared ./shared
COPY src ./src

ENV BUILD_TARGET=static
ENV NODE_ENV=production
RUN npm run build

FROM node:22-slim AS api-builder
WORKDIR /workspace

COPY api/package.json api/package-lock.json* ./api/
RUN cd api && npm ci

COPY shared ./shared
COPY api/tsconfig.json ./api/
COPY api/src ./api/src
COPY api/scripts ./api/scripts
COPY api/data ./api/data

RUN cd api && npm run build

FROM node:22-slim AS runner
WORKDIR /workspace

ENV NODE_ENV=production
ENV PORT=8080
ENV FOOD_DB_PATH=/workspace/api/data/foods.db
ENV STATIC_DIR=/workspace/out

COPY api/package.json api/package-lock.json* ./api/
RUN cd api && npm ci --omit=dev && npm cache clean --force

COPY --from=api-builder /workspace/api/dist ./api/dist
COPY --from=api-builder /workspace/api/data/foods.db ./api/data/foods.db
COPY --from=web-builder /workspace/out ./out

USER node
EXPOSE 8080

CMD ["node", "api/dist/api/src/index.js"]
