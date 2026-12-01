# Imagen web de la App (Expo) para Kubero, igual que fronted: Node exporta el sitio y nginx lo sirve.
FROM docker.io/library/node:24-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# URL del API Gateway que queda grabada en la App al exportar (por defecto, Kubero). En la web las llamadas van
# por el proxy de nginx en el mismo dominio (EXPO_PUBLIC_WEB_PROXY=1, ver nginx.conf y api-base.web.ts).
ARG EXPO_PUBLIC_API_URL=https://api-gateway.inf.uct.cl/api
ENV EXPO_PUBLIC_API_URL=$EXPO_PUBLIC_API_URL
ENV EXPO_PUBLIC_WEB_PROXY=1

RUN test -n "$EXPO_PUBLIC_API_URL" && npx expo export --platform web --output-dir dist

FROM docker.io/library/nginx:stable-alpine

# A dónde reenvía nginx /gateway-proxy/ (sin "/" final). Se fija AL CONSTRUIR: Kubero monta el sistema de
# archivos en solo lectura, así que la configuración no se puede escribir al arrancar (igual que 2/fronted).
ARG API_GATEWAY_URL=https://api-gateway.inf.uct.cl/api

# PID y temporales en /tmp (emptyDir de Kubero): con "solo lectura" no se puede escribir en /var/cache/nginx ni /run.
COPY nginx-main.conf /etc/nginx/nginx.conf
COPY nginx.conf /tmp/default.conf.template
RUN envsubst '${API_GATEWAY_URL}' < /tmp/default.conf.template > /etc/nginx/conf.d/default.conf \
    && rm /tmp/default.conf.template \
    && grep -q "proxy_pass ${API_GATEWAY_URL}/;" /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
