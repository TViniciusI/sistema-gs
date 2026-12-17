"use server";

import { revalidatePath } from "next/cache";
import { getProfile } from "@/lib/auth";
import {
  applyCatalogFixes,
  fetchCampoCalibrationFull,
  fetchCampoOrderFresh,
  getCampoCalibration,
  identityFromCatalog,
  jobForSlot,
  listCampoCalibrations,
  loadOsCatalogCheck,
  newCalibrationId,
  parseOsCalibrationSlots,
  rawOsSlots,
  saveCampoCalibration,
  saveCampoOrder,
  slotJobResolver,
} from "@/lib/campo-data";
import { bumpCampoCache, CAMPO_TAGS } from "@/lib/campo-data/cache";
import {
  certificateCalibrationDate,
  nextCalibrationDateFrom,
} from "@/lib/certificado/dates";
import {
  certificateSignatory,
  osFuncoesFromRaw,
} from "@/lib/certificado/signatory";

function text(value: unknown) {
  return String(value ?? "").trim();
}

function todayIsoSp() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/**
 * Cria (ou reabre) a calibração do slot da OS no escritório — sem precisar
 * do app GS Campo. Grava `savecalib` + liga `slot.jobId` via `saveos`.
 */
export async function createOrOpenCalibFromSlotAction(input: {
  osId: string;
  slotId: string;
}): Promise<{ ok: boolean; error?: string; jobId?: string; created?: boolean }> {
  const profile = await getProfile();
  if (!profile) return { ok: false, error: "Sessão expirada." };

  const osId = text(input.osId);
  const slotId = text(input.slotId);
  if (!osId || !slotId) return { ok: false, error: "OS/slot inválidos." };

  bumpCampoCache(CAMPO_TAGS.orders, CAMPO_TAGS.calibrations);
  const [os, calibrations] = await Promise.all([
    fetchCampoOrderFresh(osId),
    listCampoCalibrations(),
  ]);
  if (!os) return { ok: false, error: "OS não encontrada." };

  const slotsLite = parseOsCalibrationSlots(os);
  const slotLite = slotsLite.find((s) => s.id === slotId);
  if (!slotLite) return { ok: false, error: "Certificado não encontrado na OS." };

  const existing = jobForSlot(slotLite, os, calibrations);
  let jobId = existing?.id || slotLite.jobId;
  if (jobId && !existing) {
    const full = await getCampoCalibration(jobId);
    if (full) jobId = full.id;
  }

  if (jobId) {
    // Garante vínculo no slot mesmo se a lista leve estava atrasada.
    if (!slotLite.jobId || slotLite.jobId !== jobId) {
      const rawSlots = rawOsSlots(os);
      const nextSlots = rawSlots.map((slot) =>
        text(slot.id) === slotId ? { ...slot, jobId } : slot,
      );
      const linked = await saveCampoOrder({
        id: os.id,
        number: os.number,
        status: os.status,
        updatedAt: new Date().toISOString(),
        calibrationSlotsJson: JSON.stringify(nextSlots),
      });
      if (!linked.ok) {
        return {
          ok: false,
          error: linked.error || "Calibração existe, mas não liguei o slot.",
        };
      }
    }
    revalidatePath(`/os/${os.id}`);
    revalidatePath(`/os/${os.id}/certificados`);
    revalidatePath(`/os/${os.id}/certificados/${encodeURIComponent(slotId)}`);
    revalidatePath(`/calibracao/${encodeURIComponent(jobId)}`);
    return { ok: true, jobId, created: false };
  }

  const rawSlot =
    rawOsSlots(os).find((slot) => text(slot.id) === slotId) || {};
  const rdo =
    os.raw.rdo && typeof os.raw.rdo === "object"
      ? (os.raw.rdo as Record<string, unknown>)
      : {};

  const id = newCalibrationId();
  const number =
    slotLite.certificateNumber ||
    text(rawSlot.certificateNumber) ||
    text(rawSlot.number);
  const kind = slotLite.kind || text(rawSlot.kind) || "volumetric";
  const clientName =
    os.clientName || text(rdo.client) || text(rdo.clientName) || "";
  const technicianName = certificateSignatory({
    stored: "",
    osTechnicianName: os.technicianName || text(rdo.technicianName),
    funcoes: osFuncoesFromRaw(os.raw),
  });

  const payload: Record<string, unknown> = {
    id,
    number,
    kind,
    status: "draft",
    osId: os.id,
    osNumber: os.number,
    calibrationSlotId: slotId,
    clientName,
    clientCnpj: text(rdo.cnpj),
    serviceRequester: text(rdo.requester) || text(rdo.serviceRequester),
    site: text(rdo.site) || slotLite.installLocation,
    installLocation: slotLite.installLocation || text(rawSlot.installLocation),
    systemType: text(rawSlot.systemType) || text(rdo.systemType),
    systemId: text(rawSlot.systemId),
    systemTag: text(rawSlot.systemTag),
    assemblyKind: text(rawSlot.assemblyKind),
    presetTag: text(rawSlot.presetTag),
    presetManufacturer: text(rawSlot.presetManufacturer),
    presetModel: text(rawSlot.presetModel),
    presetSerial: text(rawSlot.presetSerial),
    instrumentRole: text(rawSlot.instrumentRole),
    equipmentId: text(rawSlot.equipmentId),
    equipmentTag: slotLite.equipmentTag || text(rawSlot.equipmentTag),
    equipmentType: slotLite.equipmentType || text(rawSlot.equipmentType),
    manufacturer: slotLite.manufacturer || text(rawSlot.manufacturer),
    model: slotLite.model || text(rawSlot.model),
    serialNumber: slotLite.serialNumber || text(rawSlot.serialNumber),
    workingPrinciple: text(rawSlot.workingPrinciple),
    fluid: text(rawSlot.product) || text(rawSlot.fluid),
    technicianName,
    // Prioriza a data que o técnico colocou no adesivo (labelDate).
    calibrationDate:
      certificateCalibrationDate(
        "",
        slotLite.labelDate || text(rawSlot.labelDate),
        todayIsoSp(),
      ) || todayIsoSp(),
    nextCalibrationDate: nextCalibrationDateFrom(
      certificateCalibrationDate(
        "",
        slotLite.labelDate || text(rawSlot.labelDate),
        todayIsoSp(),
      ) || todayIsoSp(),
    ),
    ambientTemp: "",
    humidity: "",
    pressure: "",
    meterKFactorFound: "",
    meterKFactorLeft: "",
    measurementUncertainty: "",
    coverageFactor: "2",
    effectiveDof: "",
    points: [],
    standards: [],
  };

  const saved = await saveCampoCalibration({
    id,
    number,
    kind,
    clientName,
    payload,
  });
  if (!saved.ok || !saved.id) {
    return {
      ok: false,
      error: saved.error || "Falha ao criar a calibração na planilha.",
    };
  }

  const rawSlots = rawOsSlots(os);
  const nextSlots = rawSlots.map((slot) =>
    text(slot.id) === slotId
      ? {
          ...slot,
          jobId: saved.id,
          certificateNumber:
            text(slot.certificateNumber) || text(slot.number) || number,
        }
      : slot,
  );
  const linked = await saveCampoOrder({
    id: os.id,
    number: os.number,
    status: os.status,
    updatedAt: new Date().toISOString(),
    calibrationSlotsJson: JSON.stringify(nextSlots),
  });
  if (!linked.ok) {
    return {
      ok: false,
      error:
        linked.error ||
        "Calibração criada, mas não consegui ligar o slot na OS. Abra Calibração e tente de novo.",
      jobId: saved.id,
      created: true,
    };
  }

  bumpCampoCache(CAMPO_TAGS.orders, CAMPO_TAGS.calibrations);
  revalidatePath(`/os/${os.id}`);
  revalidatePath(`/os/${os.id}/certificados`);
  revalidatePath(`/os/${os.id}/certificados/${encodeURIComponent(slotId)}`);
  revalidatePath(`/calibracao/${encodeURIComponent(saved.id)}`);
  revalidatePath("/calibracao");
  return { ok: true, jobId: saved.id, created: true };
}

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
