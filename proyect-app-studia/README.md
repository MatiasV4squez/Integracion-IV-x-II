# Studia — app de tutorías entre pares

App móvil y web (Expo + React Native + TypeScript) del Sistema de Tutorías entre Pares.
Se conecta a los microservicios a través del API Gateway; sin backend funciona en **modo demo** con
datos de ejemplo. La arquitectura (limpia + hexagonal) está en [`docs/arquitectura.md`](docs/arquitectura.md).

Funciona igual en **Windows** y **Linux** (y macOS).

## Requisitos

| Qué | Versión | Windows | Linux |
|---|---|---|---|
| Node.js | 22.13 o superior | instalador de [nodejs.org](https://nodejs.org) | `nvm install 22` o el gestor de paquetes |
| Git | cualquiera | [git-scm.com](https://git-scm.com) | gestor de paquetes |
| Expo Go (celular) | compatible con el SDK 58 | Android / iOS | Android / iOS |

## 1. Instalar

```bash
cd proyect-app-studia
npm ci
```

## 2. Backend

La App usa el API Gateway desplegado en Kubero: `https://api-gateway.inf.uct.cl/api` (archivo `.env`).
No hay que configurar nada. Toda la comunicación pasa por el Gateway; la App no llama a ningún otro servidor.

El Gateway solo acepta peticiones **del navegador** desde `https://fronted.inf.uct.cl` (CORS). Por eso la versión
web llama a `/gateway-proxy` en su mismo dominio y un proxy lo reenvía al Gateway: en desarrollo el de Metro
(`metro.config.js`) y en Kubero el de nginx (`nginx.conf`). El celular llama al Gateway directamente.

## 3. Correr

```bash
npx expo start
```

Escanea el código QR con Expo Go. El celular y el PC deben estar en la misma red Wi-Fi solo para cargar la App;
los datos vienen de Kubero. Si la red no permite conexiones entre equipos (redes de universidad), usa
`npx expo start --tunnel`.

## 4. Generar el APK

Con una cuenta de [expo.dev](https://expo.dev), una sola vez `npx eas-cli login`, y después:

```bash
npx eas-cli build -p android --profile preview
```

El perfil `preview` de `eas.json` genera un APK que apunta al Gateway de Kubero. Al terminar, EAS entrega un
enlace para descargarlo.

## 5. Desplegar la web en Kubero (Kubernetes)

Igual que los proyectos de `2/`: un `Dockerfile` de dos etapas (Node exporta el sitio con `expo export`, nginx lo
sirve en el puerto **80**) y un workflow que publica la imagen en GHCR.

| Archivo | Qué hace |
|---|---|
| `Dockerfile` | Construye `dist/` y lo sirve con nginx. `EXPO_PUBLIC_API_URL` (build arg) es la raíz del Gateway. |
| `nginx.conf` | Plantilla de nginx: SPA, caché de `/_expo/`, sonda `/healthz` y proxy `/gateway-proxy/` → Gateway. |
| `nginx-main.conf` | `nginx.conf` principal: PID y archivos temporales en `/tmp`, el único directorio escribible en Kubero con "Sistema de archivos de solo lectura" (activado por defecto). |
| `.dockerignore` | Deja fuera `node_modules`, `.env`, `.git`, etc. |
| `.github/workflows/app-build.yml` (raíz del repo) | En cada push a `main` que toque `4/proyect-app-studia/**`, publica `ghcr.io/<propietario>/stp-app:latest` y `:<sha>`. |

En Kubero, crea la app con la imagen `ghcr.io/<propietario>/stp-app:latest`, puerto **80** y, si quieres sondas,
`/healthz`. No necesita variables de entorno en Kubero.

Kubero monta el sistema de archivos del contenedor en **solo lectura**, así que la imagen no escribe nada al arrancar
(como `2/fronted`): la configuración de nginx queda lista al construir. Por eso las direcciones son *build args*:

| Build arg | Por defecto | Uso |
|---|---|---|
| `EXPO_PUBLIC_API_URL` | `https://api-gateway.inf.uct.cl/api` | Raíz del Gateway grabada en la App (en el workflow, variable del repositorio `APP_API_URL`). |
| `API_GATEWAY_URL` | `https://api-gateway.inf.uct.cl/api` | A dónde reenvía nginx `/gateway-proxy/` (sin `/` final). |

Probar la imagen en local:

```bash
podman build -t stp-app .        # o docker build
podman run --rm -p 8090:80 stp-app
# http://localhost:8090  ·  http://localhost:8090/healthz
```
