#!/bin/sh
# Prepara el entorno de entrega: genera 2/.env con secretos aleatorios y un certificado
# autofirmado para HTTPS. No sobrescribe lo que ya exista, así que se puede repetir.
# Solo necesita Docker: openssl se ejecuta dentro de un contenedor.
set -eu

DIR="$(cd "$(dirname "$0")" && pwd)"
RAIZ="$(cd "$DIR/.." && pwd)"
ENV="$RAIZ/.env"
CERTS="$DIR/certs"

openssl_docker() {
  docker run --rm -v "$CERTS:/certs" docker.io/library/alpine:3.22 \
    sh -c "apk add --no-cache openssl >/dev/null && $1"
}

secreto() { # 48 caracteres hexadecimales (los servicios exigen 32 como mínimo)
  od -An -N24 -tx1 /dev/urandom | tr -d ' \n'
}

if [ -f "$ENV" ]; then
  echo "== $ENV ya existe; se conserva."
else
  echo "== Generando $ENV con secretos aleatorios"
  (umask 077 && : >"$ENV")
  cat >>"$ENV" <<EOF
# Generado por despliegue/preparar.sh. No lo publiques: contiene los secretos de la entrega.
# Origen público (esquema, host y puerto si no es 443). La web se compila con esta dirección.
STP_ORIGEN=${STP_ORIGEN:-https://localhost}
STP_DOMINIO=${STP_DOMINIO:-localhost}
STP_PUERTO_HTTP=${STP_PUERTO_HTTP:-80}
STP_PUERTO_HTTPS=${STP_PUERTO_HTTPS:-443}

POSTGRES_USER=stp
POSTGRES_PASSWORD=$(secreto)

JWT_SECRET=$(secreto)
INTEGRACION_SECRET=$(secreto)
INTERNAL_SERVICE_API_KEY=$(secreto)
MODERACION_INTEGRACION_SECRET=$(secreto)
EMAIL_VERIFICATION_SECRET=$(secreto)

# Por defecto los correos van a Mailpit (http://127.0.0.1:8025). Para correo real,
# indica aquí el servidor SMTP de la institución.
SMTP_HOST=mailpit
SMTP_PORT=1025
SMTP_SECURE=false
SMTP_USER=
SMTP_PASSWORD=
SMTP_FROM=STP <no-reply@stp.local>
EOF
fi

DOMINIO="$(sed -n 's/^STP_DOMINIO=//p' "$ENV" | tail -1)"
DOMINIO="${DOMINIO:-localhost}"
mkdir -p "$CERTS"
if [ -f "$CERTS/servidor.crt" ] && [ -f "$CERTS/servidor.key" ]; then
  echo "== Certificado existente en $CERTS; se conserva."
else
  echo "== Generando certificado autofirmado para $DOMINIO (válido 825 días)"
  openssl_docker "openssl req -x509 -newkey rsa:2048 -nodes -days 825 \
    -subj '/CN=$DOMINIO' \
    -addext 'subjectAltName=DNS:$DOMINIO,DNS:localhost,IP:127.0.0.1' \
    -keyout /certs/servidor.key -out /certs/servidor.crt \
    && chmod 644 /certs/servidor.crt && chmod 600 /certs/servidor.key \\
    && chown $(id -u):$(id -g) /certs/servidor.crt /certs/servidor.key" 2>/dev/null
fi

echo "Listo. Arranca con:  cd $RAIZ && docker compose up -d --build"
