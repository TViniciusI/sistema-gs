"use server";

import {
  certificatesForOs,
  emitJobFromCalibration,
  getCampoOrder,
  listCampoCalibrations,
  listCampoClients,
  listCampoFluids,
  listCampoUsers,
  loadCalibrationForEmit,
  loadClientForEmit,
} from "@/lib/campo-data";
import {
  clientFromRaw,
  enrichFluidFromCatalog,
  findClient,
  prepareCertificateJob,
  type CertClient,
  type CertFluid,
} from "@/lib/certificado/context";
import { DEFAULT_TECHNICIAN_CARGO } from "@/lib/certificado/format";
import {
  certificateSignatory,
  osFuncoesFromRaw,
} from "@/lib/certificado/signatory";
import { type CalibrationJob } from "@/lib/certificado/job";
import type { CertificateMeta } from "@/components/certificados/cert-types";

export type LivroBookCertPayload = {
  job: CalibrationJob;
  client: CertClient | null;
  meta: CertificateMeta;
};

const TZ = "America/Sao_Paulo";

function dateBr(value: Date): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(value);
}

function text(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function fluidFromRaw(raw: Record<string, unknown>): CertFluid {
  return {
    name: text(raw.name),
    densityMin: text(raw.densityMin) || text(raw.density),
    densityMax: text(raw.densityMax),
    viscosityMin: text(raw.viscosityMin) || text(raw.viscosity),
    viscosityMax: text(raw.viscosityMax),
    densityRefTemp:
      text(raw.densityRefTemp) || text(raw.temperature) || "20 °C",
    viscosityRefTemp: text(raw.viscosityRefTemp) || "40 °C",
  };
}

async function mapPool<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from(
    { length: Math.min(concurrency, Math.max(items.length, 1)) },
    async () => {
      while (next < items.length) {
        const index = next++;
        results[index] = await fn(items[index], index);
      }
    },
  );
  await Promise.all(workers);
  return results;
}

/** Monta os certificados do book sob demanda (não no SSR da página). */
export async function loadLivroBookCertsAction(osId: string): Promise<{
  ok: boolean;
  error?: string;
  certs: LivroBookCertPayload[];
  requesterName: string;
  cargos: { name: string; cargo: string }[];
  issuedDate: string;
}> {
  const id = osId.trim();
  if (!id) return { ok: false, error: "OS inválida.", certs: [], requesterName: "", cargos: [], issuedDate: dateBr(new Date()) };

  const [os, calibrations, clientList, fluids, users] = await Promise.all([
    getCampoOrder(id),
    listCampoCalibrations(),
    listCampoClients(),
    listCampoFluids(),
    listCampoUsers(),
  ]);
  if (!os) {
    return {
      ok: false,
      error: "OS não encontrada.",
      certs: [],
      requesterName: "",
      cargos: [],
      issuedDate: dateBr(new Date()),
    };
  }

  const listedClients = clientList.map((c) => clientFromRaw(c.raw));
  const fluidCatalog = fluids.map((f) => fluidFromRaw(f.raw));
  const rawSlots = Array.isArray(os.raw.calibrationSlots)
    ? os.raw.calibrationSlots
    : [];
  const candidates = certificatesForOs(os, calibrations).filter(
    (row) => row.hasCalibration,
  );

  // Concorrência baixa: Apps Script/Drive serializam; 6 saturava a fila.
  const prepared = await mapPool(candidates, 3, async (row) => {
    const slot = row.slot;
    const jobId = row.job?.id || slot.jobId;
    if (!jobId) return null;
    const calibration = await loadCalibrationForEmit(jobId);
    const { job: rawJob, hasReadings } = emitJobFromCalibration(calibration);
    if (!rawJob || !hasReadings) return null;
    const hit = findClient(listedClients, rawJob);
    let client: CertClient | null = null;
    if (hit?.id) {
      const fullClient = await loadClientForEmit(hit.id);
      if (fullClient && !fullClient.payloadLight) {
        client = clientFromRaw(fullClient.raw);
      }
    } else if (hit && hit.systems.length > 0) {
      client = hit;
    }

    const slotRaw = rawSlots.find(
      (item): item is Record<string, unknown> =>
        !!item &&
        typeof item === "object" &&
        (text((item as Record<string, unknown>).id) === slot.id ||
          text((item as Record<string, unknown>).id) ===
            rawJob.calibrationSlotId),
    );
    const slotMap: Record<string, string> | null = slotRaw
      ? Object.fromEntries(
          Object.entries(slotRaw).map(([key, value]) => [key, text(value)]),
        )
      : {
          id: slot.id,
          certificateNumber: slot.certificateNumber,
          equipmentTag: slot.equipmentTag,
          serialNumber: slot.serialNumber,
          installLocation: slot.installLocation,
          kind: slot.kind,
          jobId: slot.jobId,
          // Fallback: data do adesivo salva no slot tipado da OS.
          labelDate: slot.labelDate,
        };
    if (slotMap && !slotMap.labelDate?.trim() && slot.labelDate.trim()) {
      slotMap.labelDate = slot.labelDate.trim();
    }

    const prepared = enrichFluidFromCatalog(
      prepareCertificateJob(rawJob, slotMap, client),
      fluidCatalog,
    );
    const signatory = certificateSignatory({
      stored: prepared.technicianName,
      fieldTechnicianName: prepared.fieldTechnicianName,
      osTechnicianName: os.technicianName,
      funcoes: osFuncoesFromRaw(os.raw),
    });
    const job: CalibrationJob = signatory
      ? {
          ...prepared,
          technicianName: signatory,
          fieldTechnicianName: signatory,
        }
      : prepared;

    return {
      job,
      client,
      meta: {
        number: job.number.trim() || job.id,
        date: job.calibrationDate.trim() || dateBr(job.createdAt),
        issued: dateBr(job.updatedAt ?? job.createdAt),
      },
    } satisfies LivroBookCertPayload;
  });

  const certs = prepared.filter((item): item is LivroBookCertPayload => !!item);
  const requesterName =
    certs
      .map((item) => item.job.serviceRequester.trim())
      .find((value) => value) ||
    certs
      .map((item) => item.client?.requester?.trim() || "")
      .find((value) => value) ||
    "";

  const cargos = users
    .filter((u) => u.name.trim())
    .map((u) => ({
      name: u.name,
      cargo: u.cargo.trim() || DEFAULT_TECHNICIAN_CARGO,
    }));

  return {
    ok: true,
    certs,
    requesterName,
    cargos,
    issuedDate: dateBr(new Date()),
  };
}
