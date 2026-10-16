# ───────── Etapa 1: build ─────────
FROM node:20-alpine AS build
WORKDIR /app

# Instala as dependências primeiro para aproveitar o cache de camadas
COPY package*.json ./
RUN npm install --no-audit --no-fund

# Copia o código e gera a versão de produção (confere os tipos e roda o vite build)
COPY . .
RUN npm run build

# ───────── Etapa 2: servidor ─────────
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1
