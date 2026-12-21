import type { CampoClient } from "@/lib/campo-data/types";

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

function systemBaseLabel(system: CampoClient["systems"][number]): string {
  return text(system.systemType) || text(system.installLocation) || "Sistema";
}

/** Nome do sistema no cadastro. Se o mesmo nome se repete, acrescenta o local. */
function systemSuggestionLabel(
  system: CampoClient["systems"][number],
  systems: CampoClient["systems"],
): string {
  const base = systemBaseLabel(system);
  const sameName = systems.filter((item) => systemBaseLabel(item) === base);
  if (sameName.length < 2) return base;
  const location = text(system.installLocation);
  const withLocation = location ? `${base} · ${location}` : base;
  const sameLocation = sameName.filter(
    (item) => text(item.installLocation) === location,
  );
  if (sameLocation.length < 2) return withLocation;
  const tag = text(system.tag);
  return tag ? `${withLocation} · ${tag}` : withLocation;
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
      systems: client.systems.map((system) => ({
        label: systemSuggestionLabel(system, client.systems),
        meters: system.meterCount,
        pt100: system.pt100Count,
        meshes: system.meshCount,
        densimeters: system.densimeterCount,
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
      systems: [],
    },
    today,
  };
}
