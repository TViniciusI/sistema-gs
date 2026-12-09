import type { CampoOrder } from "./types";

function normalizeStatus(status: string) {
  return status.trim().toLowerCase().replace(/\s+/g, "");
}

/** Status em que o técnico ainda pode preencher RDO (igual ao app). */
export function canFillRdoStatus(status: string) {
  const s = normalizeStatus(status);
  return s === "comtecnico" || s === "emandamento" || s === "rascunho";
}

export function isTechOpenStatus(status: string) {
  const s = normalizeStatus(status);
  return (
    s === "comtecnico" ||
    s === "emandamento" ||
    s === "rascunho" ||
    s === "servicoencerrado"
  );
}

export type TechOsLite = {
  id: string;
  number: string;
  status: string;
  clientName: string;
  technicianName: string;
  startsAt: string;
  updatedAt: string;
  rdoCount: number;
  site: string;
  service: string;
};

function text(value: unknown) {
  return String(value ?? "").trim();
}

export function toTechOsLite(os: CampoOrder): TechOsLite {
  const rdo =
    os.raw.rdo && typeof os.raw.rdo === "object"
      ? (os.raw.rdo as Record<string, unknown>)
      : {};
  const site =
    text(rdo.site) ||
    [rdo.city, rdo.state].filter(Boolean).join("/") ||
    text(rdo.baseName);
  return {
    id: os.id,
    number: os.number,
    status: os.status,
    clientName: os.clientName || text(rdo.client),
    technicianName: os.technicianName,
    startsAt: os.startsAt,
    updatedAt: os.updatedAt,
    rdoCount: os.rdoCount,
    site,
    service: text(rdo.service),
  };
}

/** Nomes da equipe da OS (técnicos + responsável já salvo). */
export function osTeamNames(os: CampoOrder, extra?: string) {
  const rdo =
    os.raw.rdo && typeof os.raw.rdo === "object"
      ? (os.raw.rdo as Record<string, unknown>)
      : {};
  const raw = [
    os.technicianName,
    text(os.raw.technicianName),
    text(rdo.technicianName),
    text(extra),
  ]
    .filter(Boolean)
    .join(", ");
  const parts = raw
    .split(/[,;|/]/)
    .map((p) => p.trim())
    .filter(Boolean);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const name of parts) {
    const key = name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out;
}

/** Data de hoje em America/Sao_Paulo no formato YYYY-MM-DD. */
export function todayIsoDateSp() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** Converte YYYY-MM-DD (date input) para ISO com meio-dia SP. */
export function dateInputToIso(dateYmd: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateYmd.trim());
  if (!m) return new Date().toISOString();
  return `${m[1]}-${m[2]}-${m[3]}T12:00:00.000-03:00`;
}

export function isoToDateInput(raw: string) {
  const value = text(raw);
  if (!value) return todayIsoDateSp();
  const ymd = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (ymd) return `${ymd[1]}-${ymd[2]}-${ymd[3]}`;
  const dmy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  }
  const t = Date.parse(value);
  if (!Number.isFinite(t)) return todayIsoDateSp();
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(t));
}
