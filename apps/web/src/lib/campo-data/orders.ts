import { unstable_cache } from "next/cache";
import { cache } from "react";
import {
  bumpCampoCache,
  cachedList,
  CAMPO_TAGS,
  orWhenUnavailable,
  requireGateOk,
  requireGatePayload,
} from "./cache";
import { gateGet, gatePost } from "./gate";
import { isOfficeHiddenOrder } from "./office-filters";
import { parseOrder } from "./parse";
import type { CampoOrder } from "./types";

export const listCampoOrders = cachedList(
  "listCampoOrders",
  [CAMPO_TAGS.orders],
  async (): Promise<CampoOrder[]> => {
    const payload = requireGateOk(
      await gateGet(
        { action: "listos" },
        { withToken: false, timeoutMs: 45_000 },
      ),
      "listos",
    );
    const list = Array.isArray(payload.orders) ? payload.orders : [];
    return (list.map(parseOrder).filter(Boolean) as CampoOrder[])
      .filter((os) => !isOfficeHiddenOrder(os))
      .sort((a, b) => b.number.localeCompare(a.number, "pt-BR"));
  },
  undefined,
  () => [],
);

async function loadCampoOrder(id: string): Promise<CampoOrder | null> {
  const payload = requireGatePayload(
    await gateGet(
      { action: "getos", id },
      { withToken: false, timeoutMs: 60_000 },
    ),
    "getos",
  );
  if (payload.ok !== true) return null;
  const raw =
    payload.order ?? (Array.isArray(payload.orders) ? payload.orders[0] : null);
  const os = parseOrder(raw);
  if (!os || isOfficeHiddenOrder(os)) return null;
  return os;
}

/** Sem cache: leitura antes de gravar correções. */
export const fetchCampoOrderFresh = (id: string) =>
  orWhenUnavailable(() => loadCampoOrder(id), null);

/** Detalhe da OS com cache curto + dedupe no request. */
export const getCampoOrder = cache(async (id: string) => {
  const key = String(id || "").trim();
  if (!key) return null;
  return orWhenUnavailable(
    unstable_cache(() => loadCampoOrder(key), ["getCampoOrder", key], {
      revalidate: 45,
      tags: [CAMPO_TAGS.orders],
    }),
    null,
  );
});

/**
 * Número da OS a partir da lista cacheada — permite iniciar Drive
 * em paralelo com `getCampoOrder` sem waterfall.
 */
export const resolveCampoOsNumber = cache(async (id: string) => {
  const key = String(id || "").trim();
  if (!key) return "";
  const orders = await listCampoOrders();
  const hit = orders.find((os) => os.id === key);
  if (hit?.number) return hit.number;
  const detail = await getCampoOrder(key);
  return detail?.number || "";
});

/** Mesmo contrato do app: `action=saveos` com campos flat. */
export async function saveCampoOrder(
  fields: Record<string, string>,
): Promise<{ ok: boolean; error?: string; id?: string }> {
  const id = String(fields.id || "").trim();
  if (!id) return { ok: false, error: "ID da OS ausente." };
  const payload = await gatePost(
    { action: "saveos", ...fields },
    { timeoutMs: 90_000 },
  );
  if (!payload) {
    return { ok: false, error: "Sem resposta do gate (rede/Apps Script)." };
  }
  if (payload.ok !== true) {
    return {
      ok: false,
      error: String(payload.error || payload.message || "Falha ao salvar OS."),
    };
  }
  bumpCampoCache(CAMPO_TAGS.orders);
  return { ok: true, id };
}

/**
 * Mesmo contrato do app (`AccountApi.saveDailyRdo` / `saveRdo_`):
 * `action=saverdo` com um dia de RDO.
 */
export async function saveCampoRdo(
  fields: Record<string, string>,
): Promise<{ ok: boolean; error?: string; id?: string; rdoId?: string }> {
  const osId = String(fields.osId || fields.id || "").trim();
  if (!osId) return { ok: false, error: "ID da OS ausente." };
  const rdoId = String(fields.rdoId || "").trim();
  if (!rdoId) return { ok: false, error: "ID do RDO ausente." };

  const payload = await gatePost(
    { action: "saverdo", ...fields, osId, id: osId, rdoId },
    { timeoutMs: 90_000 },
  );
  if (!payload) {
    return { ok: false, error: "Sem resposta do gate (rede/Apps Script)." };
  }
  if (payload.ok !== true) {
    return {
      ok: false,
      error: String(payload.error || payload.message || "Falha ao salvar RDO."),
    };
  }
  bumpCampoCache(CAMPO_TAGS.orders);
  return {
    ok: true,
    id: osId,
    rdoId: String(payload.rdoId || rdoId),
  };
}
