import {
  enrichFluidFromCatalog,
  prepareCertificateJob,
  type CertClient,
  type CertFluid,
} from "./context";
import type { CalibrationJob } from "./job";
import { certificateSignatory } from "./signatory";

/** Slot da OS só com textos — o que `prepareCertificateJob` consulta. */
export type EmitSlot = Record<string, string>;

export type EmittedCertificate = {
  job: CalibrationJob;
  meta: { number: string; date: string; issued: string };
};

export function dateBr(value: Date): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(value);
}

function text(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

export function fluidFromRaw(raw: Record<string, unknown>): CertFluid {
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

/** Slot bruto da OS (com `labelDate` do adesivo); sem ele, o slot já lido. */
export function emitSlotFor(
  rawSlots: unknown,
  slot: EmitSlot & { id: string; labelDate: string },
  jobSlotId: string,
): EmitSlot {
  const found = (Array.isArray(rawSlots) ? rawSlots : []).find(
    (item): item is Record<string, unknown> => {
      if (!item || typeof item !== "object") return false;
      const id = text((item as Record<string, unknown>).id);
      return id === slot.id || (id !== "" && id === jobSlotId);
    },
  );
  const out: EmitSlot = Object.fromEntries(
    Object.entries(found ?? slot).map(([key, value]) => [key, text(value)]),
  );
  if (!out.labelDate) out.labelDate = slot.labelDate.trim();
  return out;
}

/** Mesma montagem para o certificado sozinho e para o book. */
export function composeCertificate(input: {
  job: CalibrationJob;
  slot: EmitSlot | null;
  client: CertClient | null;
  fluids: CertFluid[];
  osTechnicianName: string;
  funcoes: Record<string, string>;
}): EmittedCertificate {
  const prepared = enrichFluidFromCatalog(
    prepareCertificateJob(input.job, input.slot, input.client),
    input.fluids,
  );
  const signatory = certificateSignatory({
    stored: prepared.technicianName,
    fieldTechnicianName: prepared.fieldTechnicianName,
    osTechnicianName: input.osTechnicianName,
    funcoes: input.funcoes,
  });
  const job = signatory
    ? { ...prepared, technicianName: signatory, fieldTechnicianName: signatory }
    : prepared;
  return {
    job,
    meta: {
      number: job.number.trim() || job.id,
      date: job.calibrationDate.trim() || dateBr(job.createdAt),
      issued: dateBr(job.updatedAt ?? job.createdAt),
    },
  };
}
