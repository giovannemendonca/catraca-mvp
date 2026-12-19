# Imagem do app. Node 22 LTS.
ARG NODE_IMAGE=node:22-bookworm-slim
FROM ${NODE_IMAGE}

WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    DB_PATH=/app/data/catraca.sqlite

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY src ./src
COPY public ./public

RUN mkdir -p /app/data
EXPOSE 3000

CMD ["sh", "-c", "node src/seed.js && node src/server.js"]
