/**
 * Caché por id con vencimiento para consultas "dame estos ids" (p. ej. nombres de usuarios).
 * Solo pide al servidor los ids que faltan o vencieron, y junta en una sola petición los pedidos
 * simultáneos del mismo id. Sin React ni red: se prueba con `npm test`.
 */
export type LookupCacheOptions = { ttlMs: number; now?: () => number };

export function createLookupCache<V>(
  fetchMissing: (ids: string[], signal?: AbortSignal) => Promise<Map<string, V>>,
  { ttlMs, now = Date.now }: LookupCacheOptions,
) {
  const entries = new Map<string, { value: V | undefined; at: number }>();
  const inFlight = new Map<string, Promise<void>>();
  const fresh = (id: string) => {
    const e = entries.get(id);
    return e !== undefined && now() - e.at < ttlMs;
  };

  return {
    async get(ids: string[], signal?: AbortSignal): Promise<Map<string, V>> {
      const unique = [...new Set(ids.filter(Boolean))];
      const missing = unique.filter((id) => !fresh(id) && !inFlight.has(id));
      if (missing.length > 0) {
        const pending = fetchMissing(missing, signal).then((found) => {
          const at = now();
          // También se recuerdan los ids sin resultado, para no volver a pedirlos hasta que venzan.
          for (const id of missing) entries.set(id, { value: found.get(id), at });
        });
        const settled = pending.finally(() => missing.forEach((id) => inFlight.delete(id)));
        missing.forEach((id) => inFlight.set(id, settled));
      }
      await Promise.all(unique.flatMap((id) => (inFlight.has(id) ? [inFlight.get(id)] : [])));
      const result = new Map<string, V>();
      for (const id of unique) {
        const value = entries.get(id)?.value;
        if (value !== undefined) result.set(id, value);
      }
      return result;
    },
    /** Olvida todo (al cerrar sesión, o tras cambiar los datos de alguien). */
    clear() {
      entries.clear();
    },
  };
}
