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

El Gateway solo acepta peticiones **del navegador** desde `https://fronted.inf.uct.cl` (CORS), así que la versión
web en `localhost` no puede iniciar sesión. Para probar, usa el celular (Expo Go o el APK).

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
