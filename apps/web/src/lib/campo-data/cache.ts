import { revalidateTag, unstable_cache, updateTag } from "next/cache";
import { cache } from "react";

/** Tags compartilhadas — mutate com `bumpCampoCache`. */
export const CAMPO_TAGS = {
  orders: "campo-orders",
  clients: "campo-clients",
  calibrations: "campo-calibrations",
  standards: "campo-standards",
  fluids: "campo-fluids",
  users: "campo-users",
  drive: "campo-drive",
  osDrive: "campo-os-drive",
  staffDocs: "campo-staff-docs",
} as const;

export type CampoCacheTag = (typeof CAMPO_TAGS)[keyof typeof CAMPO_TAGS];

/** TTL: navegar entre telas reaproveita; save invalida na hora. */
export const CAMPO_LIST_REVALIDATE_SECONDS = 180;

export function bumpCampoCache(...tags: CampoCacheTag[]) {
  for (const tag of tags) {
    try {
      // Preferido em Server Actions (read-your-own-writes).
      updateTag(tag);
    } catch {
      revalidateTag(tag, "max");
    }
  }
}

/**
 * Gate fora do ar / Apps Script estourou (HTML de erro, timeout, cota).
 * Loaders cacheados lançam isto em vez de devolver lista vazia: o Data Cache
 * não grava erro e, se já havia cópia, continua servindo a última boa.
 */
export class GateUnavailableError extends Error {
  constructor(what: string) {
    super(`Gate indisponível: ${what}`);
    this.name = "GateUnavailableError";
  }
}

export function requireGateOk(
  payload: Record<string, unknown> | null,
  what: string,
): Record<string, unknown> {
  if (!payload || payload.ok !== true) throw new GateUnavailableError(what);
  return payload;
}

/** Só a resposta nula (sem JSON) é falha; `ok:false` é resposta do gate. */
export function requireGatePayload(
  payload: Record<string, unknown> | null,
  what: string,
): Record<string, unknown> {
  if (!payload) throw new GateUnavailableError(what);
  return payload;
}

export async function orWhenUnavailable<T>(
  run: () => Promise<T>,
  fallback: T,
): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (!(error instanceof GateUnavailableError)) throw error;
    console.error(error.message);
    return fallback;
  }
}

/** Erro rápido (HTML de cota/lock) merece uma segunda tentativa; timeout não. */
const QUICK_FAILURE_MS = 8_000;

/**
 * Cache cross-request (Data Cache) + dedupe por request (React.cache).
 * `key` deve ser estável e único por função. Com `fallback`, gate fora do ar
 * devolve a última lista boa desta instância (ou o fallback) sem cachear.
 */
export function cachedList<T>(
  key: string,
  tags: CampoCacheTag[],
  loader: () => Promise<T>,
  revalidateSeconds = CAMPO_LIST_REVALIDATE_SECONDS,
  fallback?: () => T,
): () => Promise<T> {
  const cached = unstable_cache(loader, [key], {
    revalidate: revalidateSeconds,
    tags,
  });
  let lastGood: { value: T } | null = null;
  return cache(async () => {
    const started = Date.now();
    try {
      const value = await cached();
      lastGood = { value };
      return value;
    } catch (error) {
      if (!(error instanceof GateUnavailableError) || !fallback) throw error;
      if (Date.now() - started < QUICK_FAILURE_MS) {
        try {
          const value = await cached();
          lastGood = { value };
          return value;
        } catch (retryError) {
          if (!(retryError instanceof GateUnavailableError)) throw retryError;
        }
      }
      console.error(`${error.message} (${key})`);
      return lastGood ? lastGood.value : fallback();
    }
  });
}
