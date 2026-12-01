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

# A dónde reenvía nginx /gateway-proxy/. En el clúster se puede apuntar al Service interno del Gateway
# (p. ej. http://stp-api-gateway:8080/api) cambiando esta variable de entorno del contenedor.
ENV API_GATEWAY_URL=https://api-gateway.inf.uct.cl/api
# La imagen de nginx lee los DNS de /etc/resolv.conf y los deja en ${NGINX_LOCAL_RESOLVERS} para la plantilla.
ENV NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1

COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
