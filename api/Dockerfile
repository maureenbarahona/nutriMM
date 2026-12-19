# Build from repository root:
#   docker build -f api/Dockerfile -t nutrimm-api .

FROM node:22-slim AS builder
WORKDIR /workspace

COPY api/package.json api/package-lock.json* ./api/
RUN cd api && npm install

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

COPY api/package.json api/package-lock.json* ./api/
RUN cd api && npm install --omit=dev && npm cache clean --force

COPY --from=builder /workspace/api/dist ./api/dist
COPY --from=builder /workspace/api/data/foods.db ./api/data/foods.db

USER node
EXPOSE 8080

CMD ["node", "api/dist/api/src/index.js"]
