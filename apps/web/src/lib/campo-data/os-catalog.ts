import { digitsOnly } from "@gs/shared";
import {
  fetchCampoClientFresh,
  getCampoClient,
  listCampoClients,
} from "./clients";
import {
  checkOsSlotsAgainstCatalog,
  type OsCatalogCheck,
  type SlotJobIdentity,
} from "./os-catalog-check";
import { jobForSlot, type OsCalibrationSlotLite } from "./os-docs";
import type { CampoCalibration } from "./catalog";
import type { CampoClient, CampoOrder } from "./types";

type Rec = Record<string, unknown>;

function text(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function nameKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function rawOsSlots(os: CampoOrder): Rec[] {
  const raw = Array.isArray(os.raw.calibrationSlots)
    ? os.raw.calibrationSlots
    : [];
  return raw.filter(
    (item): item is Rec =>
      !!item && typeof item === "object" && !!text((item as Rec).id),
  );
}

function liteSlot(slot: Rec): OsCalibrationSlotLite {
  return {
    id: text(slot.id),
    kind: text(slot.kind),
    certificateNumber: text(slot.certificateNumber || slot.number),
    serialNumber: text(slot.serialNumber),
    equipmentTag: text(slot.equipmentTag),
    equipmentType: text(slot.equipmentType),
    manufacturer: text(slot.manufacturer),
    model: text(slot.model),
    installLocation: text(slot.installLocation),
    labelDate: text(slot.labelDate),
    jobId: text(slot.jobId),
  };
}

export function slotJobResolver(
  os: CampoOrder,
  calibrations: CampoCalibration[],
): (slot: Rec) => SlotJobIdentity | null {
  return (slot) => {
    const job = jobForSlot(liteSlot(slot), os, calibrations);
    if (!job) return null;
    const raw = job.raw;
    return {
      id: job.id,
      number: job.number,
      status: job.status,
      equipmentTag: text(raw.equipmentTag),
      serialNumber: text(raw.serialNumber),
      systemTag: text(raw.systemTag),
      presetTag: text(raw.presetTag),
      fluid: text(raw.fluid),
    };
  };
}

/** Cliente da OS: CNPJ do RDO, nome, ou o cliente das calibrações da OS. */
export async function findOsClientId(
  os: CampoOrder,
  calibrations: CampoCalibration[],
): Promise<string> {
  const clients = await listCampoClients();
  const rdo = (
    os.raw.rdo && typeof os.raw.rdo === "object" ? os.raw.rdo : {}
  ) as Rec;
  const cnpj = digitsOnly(text(rdo.cnpj));
  if (cnpj) {
    const hit = clients.find((c) => digitsOnly(c.cnpj) === cnpj);
    if (hit) return hit.id;
  }
  const name = nameKey(text(rdo.client) || os.clientName);
  if (name) {
    const hit = clients.find((c) => nameKey(c.name) === name);
    if (hit) return hit.id;
  }
  for (const job of calibrations) {
    if (text(job.raw.osId) !== os.id) continue;
    const id = text(job.raw.clientId);
    if (id && clients.some((c) => c.id === id)) return id;
  }
  return "";
}

function clientSystems(client: CampoClient | null): unknown {
  if (!client) return [];
  return Array.isArray(client.raw.systems)
    ? client.raw.systems
    : client.systems;
}

export async function loadOsCatalogCheck(
  os: CampoOrder,
  calibrations: CampoCalibration[],
  options?: { fresh?: boolean },
): Promise<OsCatalogCheck & { clientId: string }> {
  const slots = rawOsSlots(os);
  if (slots.length === 0) return { checked: false, issues: [], clientId: "" };
  const clientId = await findOsClientId(os, calibrations);
  if (!clientId) return { checked: false, issues: [], clientId: "" };
  const client = options?.fresh
    ? await fetchCampoClientFresh(clientId)
    : await getCampoClient(clientId);
  if (!client || client.payloadLight) {
    return { checked: false, issues: [], clientId };
  }
  const result = checkOsSlotsAgainstCatalog({
    slots,
    systems: clientSystems(client),
    jobForSlot: slotJobResolver(os, calibrations),
  });
  return { ...result, clientId };
}
