"use server";

import { revalidatePath } from "next/cache";
import { getProfile } from "@/lib/auth";
import {
  applyCatalogFixes,
  fetchCampoCalibrationFull,
  fetchCampoOrderFresh,
  identityFromCatalog,
  listCampoCalibrations,
  loadOsCatalogCheck,
  rawOsSlots,
  saveCampoCalibration,
  saveCampoOrder,
  slotJobResolver,
} from "@/lib/campo-data";
import { bumpCampoCache, CAMPO_TAGS } from "@/lib/campo-data/cache";

export type CatalogFixResult = {
  ok: boolean;
  error?: string;
  relinked?: string[];
  removed?: string[];
  calibrationsUpdated?: string[];
};

/**
 * Atualiza para o cadastro atual os certificados da OS que apontam para
 * instrumentos que não existem mais, e remove os duplicados vazios.
 * Tudo é recalculado aqui com leitura sem cache; o que chegou do cliente só
 * escolhe quais slots corrigir.
 */
export async function fixOsCatalogSlots(input: {
  osId: string;
  slotIds: string[];
}): Promise<CatalogFixResult> {
  const profile = await getProfile();
  if (!profile) return { ok: false, error: "Sessão expirada." };
  if (profile.role !== "admin" && profile.role !== "office") {
    return { ok: false, error: "Sem permissão para corrigir a OS." };
  }
  const wanted = new Set(input.slotIds.map((id) => String(id || "").trim()));
  if (wanted.size === 0) return { ok: false, error: "Nada selecionado." };

  bumpCampoCache(
    CAMPO_TAGS.calibrations,
    CAMPO_TAGS.orders,
    CAMPO_TAGS.clients,
  );
  const [os, calibrations] = await Promise.all([
    fetchCampoOrderFresh(input.osId),
    listCampoCalibrations(),
  ]);
  if (!os) return { ok: false, error: "OS não encontrada." };
  if (calibrations.length === 0) {
    return {
      ok: false,
      error: "Não consegui ler as calibrações. Tente de novo.",
    };
  }

  const check = await loadOsCatalogCheck(os, calibrations, { fresh: true });
  if (!check.checked) {
    return {
      ok: false,
      error: "Não consegui ler o cadastro do cliente. Tente de novo.",
    };
  }
  const selected = check.issues.filter(
    (issue) => wanted.has(issue.slotId) && issue.action !== "none",
  );
  if (selected.length === 0) {
    return {
      ok: false,
      error: "Nada a corrigir — a OS já mudou. Atualize a página.",
    };
  }

  const calibrationsUpdated: string[] = [];
  for (const issue of selected) {
    if (issue.action !== "relink" || !issue.jobId || !issue.replacement)
      continue;
    const full = await fetchCampoCalibrationFull(issue.jobId);
    if (!full || full.raw._payloadLight === true) {
      return {
        ok: false,
        error: `Não consegui ler a calibração ${issue.jobNumber || issue.jobId} completa. Nada foi alterado na OS.`,
        calibrationsUpdated,
      };
    }
    const payload = {
      ...full.raw,
      ...identityFromCatalog(issue.replacement),
      calibrationSlotId: issue.slotId,
    };
    const saved = await saveCampoCalibration({
      id: full.id,
      number: full.number,
      kind: full.kind,
      clientName: full.clientName,
      payload,
    });
    if (!saved.ok) {
      return {
        ok: false,
        error: `${issue.jobNumber}: ${saved.error || "falha ao salvar a calibração."} A OS não foi alterada.`,
        calibrationsUpdated,
      };
    }
    calibrationsUpdated.push(issue.jobNumber);
  }

  const slots = rawOsSlots(os);
  const fixed = applyCatalogFixes(
    slots,
    selected,
    slotJobResolver(os, calibrations),
  );
  if (fixed.slots.length === 0) {
    return { ok: false, error: "A correção esvaziaria a OS — cancelado." };
  }
  const saved = await saveCampoOrder({
    id: os.id,
    number: os.number,
    status: os.status,
    updatedAt: new Date().toISOString(),
    calibrationSlotsJson: JSON.stringify(fixed.slots),
  });
  if (!saved.ok) {
    return {
      ok: false,
      error: saved.error || "Falha ao salvar a OS.",
      calibrationsUpdated,
    };
  }
  bumpCampoCache(CAMPO_TAGS.orders, CAMPO_TAGS.calibrations);
  revalidatePath(`/os/${os.id}`);
  revalidatePath(`/os/${os.id}/certificados`);
  return {
    ok: true,
    relinked: fixed.relinked,
    removed: fixed.removed,
    calibrationsUpdated,
  };
}
