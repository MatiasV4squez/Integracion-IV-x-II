// Configuración de Metro: la de Expo más un proxy para la versión web en desarrollo.
const https = require('node:https');
const http = require('node:http');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

/**
 * El API Gateway solo acepta peticiones del navegador desde https://fronted.inf.uct.cl (CORS), así que la web en
 * localhost no puede llamarlo directamente. En desarrollo, la App web llama a /gateway-proxy/* en el mismo
 * servidor de Metro y este reenvía la petición al Gateway (de servidor a servidor no hay CORS).
 * Solo afecta a `expo start`: el celular y el sitio exportado siguen llamando al Gateway directamente.
 */
const PROXY_PREFIX = '/gateway-proxy';
const gateway = process.env.EXPO_PUBLIC_API_URL ? new URL(process.env.EXPO_PUBLIC_API_URL.replace(/\/+$/, '')) : null;

function proxyAlGateway(req, res) {
  const destino = new URL(gateway.pathname + req.url.slice(PROXY_PREFIX.length), gateway);
  const headers = { ...req.headers, host: destino.host };
  // Sin Origin/Referer de localhost: el Gateway responde como a cualquier cliente que no es navegador.
  delete headers.origin;
  delete headers.referer;
  const cliente = destino.protocol === 'https:' ? https : http;
  const peticion = cliente.request(destino, { method: req.method, headers }, (respuesta) => {
    res.writeHead(respuesta.statusCode ?? 502, respuesta.headers);
    respuesta.pipe(res);
  });
  peticion.on('error', (error) => {
    if (res.headersSent) return res.destroy(error);
    res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ message: `Proxy de desarrollo: no se pudo contactar al Gateway (${error.message}).`, statusCode: 502 }));
  });
  req.pipe(peticion);
}

if (gateway) {
  const anterior = config.server.enhanceMiddleware;
  config.server.enhanceMiddleware = (middleware, server) => {
    const base = anterior ? anterior(middleware, server) : middleware;
    return (req, res, next) => (req.url?.startsWith(`${PROXY_PREFIX}/`) ? proxyAlGateway(req, res) : base(req, res, next));
  };
}

module.exports = config;
