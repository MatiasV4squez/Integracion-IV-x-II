/**
 * Subida multipart en el celular con XMLHttpRequest (la red nativa de React Native).
 *
 * Desde Expo SDK 52 el `fetch` global es `expo/fetch`, que no acepta archivos `{ uri, name, type }` en FormData, y
 * leer los bytes con expo-file-system falla en Expo Go ("Missing 'READ' permission") con los archivos del selector
 * de documentos. XMLHttpRequest sí sube el archivo desde su `uri` (file:// o content://) por el lado nativo.
 */
export function enviarFormulario(
  url: string,
  init: { method: string; headers: Record<string, string>; body: FormData; signal: AbortSignal },
): Promise<Response> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const abortar = () => xhr.abort();
    if (init.signal.aborted) return reject(new Error('Aborted'));
    init.signal.addEventListener('abort', abortar, { once: true });
    const fin = () => init.signal.removeEventListener('abort', abortar);

    xhr.open(init.method, url);
    for (const [k, v] of Object.entries(init.headers)) xhr.setRequestHeader(k, v);
    xhr.onload = () => {
      fin();
      const status = xhr.status;
      const sinCuerpo = status === 204 || status === 205 || status === 304;
      resolve(new Response(sinCuerpo ? null : xhr.responseText, { status, headers: { 'Content-Type': xhr.getResponseHeader('Content-Type') ?? 'application/json' } }));
    };
    xhr.onerror = () => {
      fin();
      reject(new Error(`Error de red al subir el archivo (XHR status ${xhr.status}).`));
    };
    xhr.onabort = () => {
      fin();
      reject(new Error('Aborted'));
    };
    xhr.send(init.body);
  });
}
