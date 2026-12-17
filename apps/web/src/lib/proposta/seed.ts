import type { CampoClient } from "@/lib/campo-data/types";

export type SeedClientSystem = {
  label: string;
  meters: number;
  pt100: number;
  meshes: number;
  densimeters: number;
  /** Linhas de produto/medidor para a proposta editar (remover ou manter). */
  lines: SeedSystemLine[];
};

export type SeedSystemLine = {
  system: string;
  product: string;
  quantity: number;
};

export type SeedClient = {
  name: string;
  cnpj: string;
  requester: string;
  address: string;
  site: string;
  phone: string;
  email: string;
  catalogCounts?: {
    meters: number;
    pt100: number;
    meshes: number;
    densimeters: number;
  };
  systems: SeedClientSystem[];
};

/** Tudo o que o cadastro do cliente sabe, em JSON simples. */
export type ProposalSeed = {
  clientId: string;
  clientName: string;
  cnpj: string;
  site: string;
  systemType: string;
  contact: { name: string; phone: string; email: string };
  client: SeedClient;
  today: string;
};

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : String(value ?? "").trim();
}

function rec(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function instrumentRole(raw: Record<string, unknown>): string {
  const value = text(raw.role || raw.instrumentRole || raw.equipmentType).toLowerCase();
  if (value.includes("malha") || value.includes("mesh")) return "mesh";
  if (value.includes("pt100") || value.includes("pt 100") || value === "pt") {
    return "pt100";
  }
  if (value.includes("dens")) return "densimeter";
  if (value.includes("transm") || value.includes("telemetr")) return "transmitter";
  return "meter";
}

function identified(raw: Record<string, unknown>): boolean {
  return Boolean(
    text(raw.tag) ||
      text(raw.serialNumber) ||
      text(raw.manufacturer) ||
      text(raw.model),
  );
}

function identityKey(raw: Record<string, unknown>): string {
  const serial = text(raw.serialNumber).toLowerCase();
  const tag = text(raw.tag).toLowerCase();
  if (serial || tag) return `${serial}|${tag}`;
  return text(raw.id);
}

function uniqueRoleCount(
  systems: CampoClient["systems"],
  role: "meter" | "pt100" | "densimeter" | "mesh",
  fallback: (system: CampoClient["systems"][number]) => number,
): number {
  const keys = new Set<string>();
  let unnamed = 0;
  let sawInstruments = false;
  for (const system of systems) {
    const list = Array.isArray(system.instruments) ? system.instruments : [];
    if (list.length > 0) sawInstruments = true;
    for (const item of list) {
      const raw = rec(item);
      if (!raw || instrumentRole(raw) !== role) continue;
      if (!identified(raw)) {
        unnamed += 1;
        continue;
      }
      const key = identityKey(raw);
      if (key) keys.add(key);
      else unnamed += 1;
    }
  }
  if (sawInstruments && keys.size + unnamed > 0) return keys.size + unnamed;
  return systems.reduce((sum, system) => sum + Math.max(0, fallback(system)), 0);
}

function systemLines(system: CampoClient["systems"][number]): SeedSystemLine[] {
  const label =
    system.tag || system.installLocation || system.systemType || "Sistema";
  const list = Array.isArray(system.instruments) ? system.instruments : [];
  const lines: SeedSystemLine[] = [];
  for (const item of list) {
    const raw = rec(item);
    if (!raw || instrumentRole(raw) !== "meter" || !identified(raw)) continue;
    lines.push({
      system: label,
      product: text(raw.product),
      quantity: 1,
    });
  }
  if (lines.length > 0) return lines;
  if (system.meterCount > 0) {
    return [{ system: label, product: "", quantity: system.meterCount }];
  }
  return [];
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

export function catalogCounts(client: CampoClient): {
  meters: number;
  pt100: number;
  meshes: number;
  densimeters: number;
} {
  return {
    meters: uniqueRoleCount(client.systems, "meter", (s) => s.meterCount),
    pt100: uniqueRoleCount(client.systems, "pt100", (s) => s.pt100Count),
    meshes: uniqueRoleCount(client.systems, "mesh", (s) => s.meshCount),
    densimeters: uniqueRoleCount(
      client.systems,
      "densimeter",
      (s) => s.densimeterCount,
    ),
  };
}

export function buildProposalSeed(
  client: CampoClient,
  today: string,
): ProposalSeed {
  const types = [
    ...new Set(client.systems.map((system) => text(system.systemType))),
  ].filter(Boolean);
  return {
    clientId: client.id,
    clientName: client.name,
    cnpj: client.cnpj,
    site: client.sites[0] ?? "",
    systemType: types.length === 1 ? types[0] : "",
    contact: {
      name: client.baseName,
      phone: client.basePhone,
      email: client.baseEmail,
    },
    client: {
      name: client.name,
      cnpj: client.cnpj,
      requester: client.requester,
      address: clientAddress(client),
      site: client.sites[0] ?? "",
      phone: client.basePhone,
      email: client.baseEmail,
      catalogCounts: catalogCounts(client),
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
        lines: systemLines(system),
      })),
    },
    today,
  };
}

export const AD_HOC_CLIENT_ID = "avulsa";

export function blankProposalSeed(today: string): ProposalSeed {
  return {
    clientId: AD_HOC_CLIENT_ID,
    clientName: "",
    cnpj: "",
    site: "",
    systemType: "",
    contact: { name: "", phone: "", email: "" },
    client: {
      name: "",
      cnpj: "",
      requester: "",
      address: "",
      site: "",
      phone: "",
      email: "",
      catalogCounts: { meters: 0, pt100: 0, meshes: 0, densimeters: 0 },
      systems: [],
    },
    today,
  };
}
