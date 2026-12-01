/**
 * Web: el Gateway solo permite CORS desde https://fronted.inf.uct.cl. En desarrollo (`expo start --web`) las
 * llamadas van al proxy de Metro (/gateway-proxy, ver metro.config.js), que las reenvía al Gateway. El sitio
 * exportado (producción) llama al Gateway directamente.
 */
const gateway = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '') || null;
const origen = typeof window !== 'undefined' ? window.location.origin : '';

export const API_BASE = gateway && __DEV__ && origen ? `${origen}/gateway-proxy` : gateway;
