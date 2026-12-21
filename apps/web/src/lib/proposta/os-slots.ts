import { listCampoCalibrations, listCampoOrders } from "@/lib/campo-data";
import {
  instrumentsForEditing,
  type ClientInstrument,
} from "@/lib/campo-data/client-systems";
import type { CampoClient } from "@/lib/campo-data/types";

export type OsInstrumentChoice = {
  id: string;
  systemId: string;
  systemName: string;
  installLocation: string;
  role: ClientInstrument["role"];
  kind: string;
  tag: string;
  serialNumber: string;
  manufacturer: string;
  model: string;
  product: string;
  equipmentType: string;
};

const KIND_BY_ROLE: Record<ClientInstrument["role"], string> = {
  meter: "volumetric",
  pt100: "temperature",
  densimeter: "density",
  transmitter: "telemetry",
  mesh: "temperatureMesh",
};

const PREFIX: Record<string, string> = {
  volumetric: "GS-VOL",
  temperature: "GS-TEMP",
  density: "GS-DENS",
  telemetry: "GS-TEL",
  temperatureMesh: "GS-MALHA",
};

export function instrumentsFromClient(client: CampoClient): OsInstrumentChoice[] {
  const out: OsInstrumentChoice[] = [];
  for (const system of client.systems) {
    const instruments = instrumentsForEditing(system, client.equipment);
    for (const item of instruments) {
      if (!item.serialNumber && !item.tag && !item.model) continue;
      out.push({
        id: item.id,
        systemId: system.id,
        systemName: system.systemType || system.installLocation || "Sistema",
        installLocation: system.installLocation,
        role: item.role,
        kind: KIND_BY_ROLE[item.role] || "volumetric",
        tag: item.tag,
        serialNumber: item.serialNumber,
        manufacturer: item.manufacturer,
        model: item.model,
        product: item.product,
        equipmentType: item.equipmentType,
      });
    }
  }
  return out;
}

function considerNumber(raw: string, prefix: string, year: number, max: { value: number }) {
  const needle = `${prefix}-${year}-`;
  const number = raw.trim();
  if (!number.startsWith(needle)) return;
  const tail = Number.parseInt(number.slice(needle.length), 10);
  if (Number.isFinite(tail) && tail > max.value) max.value = tail;
}

export async function nextCertificateNumbers(
  kinds: string[],
): Promise<string[]> {
  const year = new Date().getFullYear();
  const [jobs, orders] = await Promise.all([
    listCampoCalibrations(),
    listCampoOrders(),
  ]);
  const counters = new Map<string, { value: number }>();
  for (const kind of kinds) {
    if (!counters.has(kind)) counters.set(kind, { value: 0 });
  }
  for (const job of jobs) {
    const prefix = PREFIX[job.kind];
    const counter = counters.get(job.kind);
    if (prefix && counter) considerNumber(job.number, prefix, year, counter);
  }
  for (const os of orders) {
    const slots = Array.isArray(os.raw.calibrationSlots)
      ? os.raw.calibrationSlots
      : [];
    for (const slot of slots) {
      if (!slot || typeof slot !== "object") continue;
      const record = slot as Record<string, unknown>;
      const kind = String(record.kind || "");
      const prefix = PREFIX[kind];
      const counter = counters.get(kind);
      if (prefix && counter) {
        considerNumber(String(record.certificateNumber || ""), prefix, year, counter);
      }
    }
  }

  return kinds.map((kind) => {
    const prefix = PREFIX[kind] || "GS-VOL";
    const counter = counters.get(kind) || { value: 0 };
    counter.value += 1;
    counters.set(kind, counter);
    return `${prefix}-${year}-${String(counter.value).padStart(4, "0")}`;
  });
}

export function slotFromInstrument(
  item: OsInstrumentChoice,
  certificateNumber: string,
  index: number,
) {
  return {
    id: `${Date.now()}_${index}`,
    kind: item.kind,
    certificateNumber,
    serialNumber: item.serialNumber,
    equipmentId: item.id,
    equipmentTag: item.tag,
    equipmentType: item.equipmentType,
    manufacturer: item.manufacturer,
    model: item.model,
    installLocation: item.installLocation,
    systemType: item.systemName,
    product: item.product,
    systemId: item.systemId,
    instrumentRole: item.role,
    jobId: "",
  };
}

export function blankSlot(kind: string, certificateNumber: string, index: number) {
  return {
    id: `${Date.now()}_${index}`,
    kind,
    certificateNumber,
    serialNumber: "",
    equipmentId: "",
    equipmentTag: "",
    equipmentType: "",
    manufacturer: "",
    model: "",
    installLocation: "",
    systemType: "",
    product: "",
    systemId: "",
    instrumentRole: "",
    jobId: "",
  };
}
