"use server";

import {
  certificatesForOs,
  fetchCampoCalibrationsFresh,
  getCampoOrder,
  listCampoClients,
  listCampoFluids,
  listCampoUsers,
  loadCalibrationForEmit,
  loadClientForEmit,
} from "@/lib/campo-data";
import {
  clientFromRaw,
  findClient,
  type CertClient,
  type CertFluid,
} from "@/lib/certificado/context";
import {
  emitSlotFor,
  fluidFromRaw,
  type EmitSlot,
} from "@/lib/certificado/emit";
import { DEFAULT_TECHNICIAN_CARGO } from "@/lib/certificado/format";
import { osFuncoesFromRaw } from "@/lib/certificado/signatory";

/**
 * O book é carregado em etapas curtas: numa OS com 100+ certificados, uma
 * requisição só passa do tempo máximo da função e volta 504.
 */

type Failure = { ok: false; error: string };

export type LivroBookEntry = {
  jobId: string;
  number: string;
  slot: EmitSlot;
  /** Calibração completa; `null` quando a lista só trouxe o resumo. */
  raw: Record<string, unknown> | null;
};

/** 1ª etapa: todas as calibrações da OS numa leitura só, sem cache. */
export async function loadLivroBookEntriesAction(osId: string): Promise<
  | Failure
  | {
      ok: true;
      entries: LivroBookEntry[];
      osTechnicianName: string;
      funcoes: Record<string, string>;
    }
> {
  const id = osId.trim();
  if (!id) return { ok: false, error: "OS inválida." };
  const [os, calibrations] = await Promise.all([
    getCampoOrder(id),
    fetchCampoCalibrationsFresh(),
  ]);
  if (!os) return { ok: false, error: "OS não encontrada." };
  if (!calibrations) {
    return { ok: false, error: "A planilha não respondeu a tempo." };
  }

  const seen = new Set<string>();
  const entries: LivroBookEntry[] = [];
  for (const row of certificatesForOs(os, calibrations)) {
    const jobId = row.job?.id || row.slot.jobId;
    if (!jobId || seen.has(jobId)) continue;
    seen.add(jobId);
    const { slot, job } = row;
    entries.push({
      jobId,
      number: slot.certificateNumber || job?.number || jobId,
      slot: emitSlotFor(
        os.raw.calibrationSlots,
        {
          id: slot.id,
          certificateNumber: slot.certificateNumber,
          equipmentTag: slot.equipmentTag,
          serialNumber: slot.serialNumber,
          installLocation: slot.installLocation,
          kind: slot.kind,
          jobId: slot.jobId,
          labelDate: slot.labelDate,
        },
        String(job?.raw.calibrationSlotId ?? ""),
      ),
      raw: job && !job.payloadLight ? job.raw : null,
    });
  }
  return {
    ok: true,
    entries,
    osTechnicianName: os.technicianName,
    funcoes: osFuncoesFromRaw(os.raw),
  };
}

/** Calibrações grandes demais para a lista (ficam em arquivo no Drive). */
export async function loadLivroBookMissingAction(
  jobIds: string[],
): Promise<{ ok: true; raws: Record<string, Record<string, unknown> | null> }> {
  const found = await Promise.all(
    jobIds.slice(0, 3).map(async (id) => {
      const calibration = await loadCalibrationForEmit(id);
      return [id, calibration?.raw ?? null] as const;
    }),
  );
  return { ok: true, raws: Object.fromEntries(found) };
}

export async function loadLivroBookCatalogAction(): Promise<{
  ok: true;
  fluids: CertFluid[];
  cargos: { name: string; cargo: string }[];
}> {
  const [fluids, users] = await Promise.all([
    listCampoFluids(),
    listCampoUsers(),
    // Deixa a lista pronta para a etapa do cliente.
    listCampoClients(),
  ]);
  return {
    ok: true,
    fluids: fluids.map((f) => fluidFromRaw(f.raw)),
    cargos: users
      .filter((u) => u.name.trim())
      .map((u) => ({
        name: u.name,
        cargo: u.cargo.trim() || DEFAULT_TECHNICIAN_CARGO,
      })),
  };
}

/** Cadastro completo do cliente, uma vez só para todos os certificados dele. */
export async function loadLivroBookClientAction(identity: {
  clientId: string;
  clientCnpj: string;
  clientName: string;
}): Promise<Failure | { ok: true; client: CertClient | null }> {
  const listed = (await listCampoClients()).map((c) => clientFromRaw(c.raw));
  const hit = findClient(listed, identity);
  if (!hit?.id) {
    return { ok: true, client: hit && hit.systems.length > 0 ? hit : null };
  }
  const full = await loadClientForEmit(hit.id);
  if (!full || full.payloadLight) {
    return { ok: false, error: "O cadastro do cliente não carregou." };
  }
  return { ok: true, client: clientFromRaw(full.raw) };
}
