import { normalizeCalibrationKind } from "@/lib/campo-data/calibration-kinds";
import type { CampoClient, CampoOrder } from "@/lib/campo-data/types";

export type SeedSlot = {
  kind: string;
  systemTag: string;
  installLocation: string;
  systemType: string;
  product: string;
};

export type SeedClientSystem = {
  label: string;
  meters: number;
  pt100: number;
  meshes: number;
  densimeters: number;
};

export type SeedClient = {
  name: string;
  cnpj: string;
  requester: string;
  address: string;
  site: string;
  phone: string;
  email: string;
  systems: SeedClientSystem[];
};

/** Tudo o que a OS (e o cadastro do cliente) sabem, em JSON simples. */
export type ProposalSeed = {
  osId: string;
  osNumber: string;
  clientName: string;
  cnpj: string;
  site: string;
  service: string;
  systemType: string;
  contact: { name: string; phone: string; email: string };
  slots: SeedSlot[];
  client: SeedClient | null;
  today: string;
};

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : String(value ?? "").trim();
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function digits(value: string): string {
  return value.replace(/\D/g, "");
}

export function findClientForOrder(
  order: CampoOrder,
  clients: CampoClient[],
): CampoClient | null {
  const rdo = record(order.raw.rdo);
  const cnpj = digits(text(rdo.cnpj));
  if (cnpj.length >= 11) {
    const byCnpj = clients.find((client) => digits(client.cnpj) === cnpj);
    if (byCnpj) return byCnpj;
  }
  const name = (text(rdo.client) || order.clientName).toLowerCase();
  if (!name) return null;
  return (
    clients.find((client) => client.name.trim().toLowerCase() === name) ?? null
  );
}

function clientAddress(client: CampoClient): string {
  const raw = client.raw;
  const street = [text(raw.street), text(raw.number), text(raw.complement)]
    .filter(Boolean)
    .join(", ")
    .replace(/,(\s*,)+/g, ",");
  const city = [
    text(raw.neighborhood),
    text(raw.city) || client.city,
    text(raw.state) || client.state,
  ]
    .filter(Boolean)
    .join(" · ");
  const cep = text(raw.cep);
  return [street, city, cep ? `CEP ${cep}` : ""].filter(Boolean).join(" — ");
}

function firstContact(rdo: Record<string, unknown>) {
  const list = Array.isArray(rdo.baseContacts) ? rdo.baseContacts : [];
  const first = record(list[0]);
  return {
    name: text(first.name) || text(rdo.baseName),
    phone: text(first.phone) || text(rdo.basePhone),
    email: text(first.email) || text(rdo.baseEmail),
  };
}

export function buildProposalSeed(
  order: CampoOrder,
  client: CampoClient | null,
  today: string,
): ProposalSeed {
  const rdo = record(order.raw.rdo);
  const slots: SeedSlot[] = (
    Array.isArray(order.raw.calibrationSlots) ? order.raw.calibrationSlots : []
  )
    .map((item) => record(item))
    .filter((slot) => text(slot.id))
    .map((slot) => ({
      kind: normalizeCalibrationKind(text(slot.kind)),
      systemTag: text(slot.systemTag),
      installLocation: text(slot.installLocation),
      systemType: text(slot.systemType),
      product: text(slot.product),
    }));

  return {
    osId: order.id,
    osNumber: order.number,
    clientName: text(rdo.client) || order.clientName,
    cnpj: text(rdo.cnpj),
    site:
      text(rdo.site) || [rdo.city, rdo.state].filter(Boolean).join("/") || "",
    service: text(rdo.service),
    systemType: text(rdo.systemType),
    contact: firstContact(rdo),
    slots,
    client: client
      ? {
          name: client.name,
          cnpj: client.cnpj,
          requester: client.requester,
          address: clientAddress(client),
          site: client.sites[0] ?? "",
          phone: client.basePhone,
          email: client.baseEmail,
          systems: client.systems.map((system) => ({
            label:
              system.tag ||
              system.installLocation ||
              system.systemType ||
              "Sistema",
            meters: system.meterCount,
            pt100: system.pt100Count,
            meshes: system.meshCount,
            densimeters: system.densimeterCount,
          })),
        }
      : null,
    today,
  };
}
