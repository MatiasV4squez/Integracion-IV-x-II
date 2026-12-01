/** En la web, el fetch del navegador sube FormData con el File elegido. */
export const enviarFormulario = (
  url: string,
  init: { method: string; headers: Record<string, string>; body: FormData; signal: AbortSignal },
): Promise<Response> => globalThis.fetch(url, init);
