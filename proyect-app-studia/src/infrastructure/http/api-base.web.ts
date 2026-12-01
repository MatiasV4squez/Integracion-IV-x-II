/**
 * Web: el API Gateway solo permite CORS desde https://fronted.inf.uct.cl. Por eso la web llama a /gateway-proxy en
 * su mismo dominio y ese proxy reenvía al Gateway:
 *   - en desarrollo (`expo start --web`), el de Metro (metro.config.js);
 *   - en la imagen de Kubero (EXPO_PUBLIC_WEB_PROXY=1, Dockerfile), el de nginx (nginx.conf).
 */
const gateway = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '') || null;
const usarProxy = __DEV__ || process.env.EXPO_PUBLIC_WEB_PROXY === '1';
const origen = typeof window !== 'undefined' ? window.location.origin : '';

export const API_BASE = gateway && usarProxy && origen ? `${origen}/gateway-proxy` : gateway;
