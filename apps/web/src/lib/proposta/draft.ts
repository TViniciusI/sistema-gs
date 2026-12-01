import {
  DEFAULT_PAYMENTS,
  SERVICE_IDS,
  addDaysIso,
  serviceText,
  serviceTitle,
  type ProposalCounts,
  type ProposalDraft,
  type ProposalItem,
  type ProposalService,
  type ProposalSystemRow,
  type ServiceId,
  type ServiceMode,
} from "./model";
import type { ProposalSeed } from "./seed";

function firstFilled(...values: Array<string | undefined>): string {
  for (const value of values) {
    const text = value?.trim() ?? "";
    if (text) return text;
  }
  return "";
}

let rowCounter = 0;
export function newRowId(prefix: string): string {
  rowCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${rowCounter}`;
}

function planFromSlots(seed: ProposalSeed) {
  const counts: ProposalCounts = {
    meters: 0,
    pt100: 0,
    meshes: 0,
    densimeters: 0,
  };
  const groups = new Map<string, ProposalSystemRow>();
  for (const slot of seed.slots) {
    switch (slot.kind) {
      case "volumetric":
      case "volumetricInverted": {
        counts.meters += 1;
        const system = firstFilled(
          slot.systemTag,
          slot.installLocation,
          slot.systemType,
          "Sistema",
        );
        const key = `${system}|${slot.product}`.toLowerCase();
        const existing = groups.get(key);
        if (existing) existing.quantity += 1;
        else
          groups.set(key, {
            id: newRowId("sys"),
            system,
            product: slot.product,
            quantity: 1,
            flow: "",
          });
        break;
      }
      case "temperature":
        counts.pt100 += 1;
        break;
      case "temperatureMesh":
        counts.meshes += 1;
        break;
      case "density":
        counts.densimeters += 1;
        break;
      default:
        break;
    }
  }
  return { counts, rows: [...groups.values()] };
}

function planFromClient(seed: ProposalSeed) {
  const counts: ProposalCounts = {
    meters: 0,
    pt100: 0,
    meshes: 0,
    densimeters: 0,
  };
  const rows: ProposalSystemRow[] = [];
  for (const system of seed.client?.systems ?? []) {
    counts.meters += system.meters;
    counts.pt100 += system.pt100;
    counts.meshes += system.meshes;
    counts.densimeters += system.densimeters;
    if (system.meters > 0) {
      rows.push({
        id: newRowId("sys"),
        system: system.label,
        product: "",
        quantity: system.meters,
        flow: "",
      });
    }
  }
  return { counts, rows };
}

function planFor(seed: ProposalSeed) {
  if (seed.slots.length > 0) return planFromSlots(seed);
  if (seed.client) return planFromClient(seed);
  return {
    counts: { meters: 0, pt100: 0, meshes: 0, densimeters: 0 },
    rows: [] as ProposalSystemRow[],
  };
}

function defaultMode(id: ServiceId, counts: ProposalCounts): ServiceMode {
  const empty =
    counts.meters + counts.pt100 + counts.meshes + counts.densimeters === 0;
  switch (id) {
    case "volumetric":
      return counts.meters > 0 || empty ? "included" : "off";
    case "temperature":
      return counts.pt100 > 0 || counts.meshes > 0 ? "included" : "off";
    case "density":
      return counts.densimeters > 0 ? "included" : "off";
    default:
      return "off";
  }
}

function defaultScope(
  seed: ProposalSeed,
  clientName: string,
  site: string,
  counts: ProposalCounts,
): string {
  const parts: string[] = [];
  if (counts.meters > 0) parts.push("calibração volumétrica");
  if (counts.pt100 > 0 || counts.meshes > 0) {
    parts.push("calibração de temperatura");
  }
  if (counts.densimeters > 0) parts.push("calibração de densidade");
  const what =
    parts.length === 0
      ? seed.service || "Serviço de calibração"
      : `Serviço de ${parts.join(", ")}`;
  const where = seed.systemType
    ? `do ${seed.systemType}`
    : "do sistema de medição";
  const at = [clientName, site].filter(Boolean).join(" – ");
  return `${what} dos instrumentos ${where}${at ? ` (${at})` : ""};`;
}

function defaultItems(counts: ProposalCounts): ProposalItem[] {
  const item = (
    description: string,
    unit: string,
    quantity = "",
  ): ProposalItem => ({
    id: newRowId("item"),
    description,
    quantity,
    unit,
    unitValue: "",
  });
  const items = [
    item("Serviço Técnico 01 - Responsável", "dias"),
    item("Aluguel do Master", "dias"),
    item("Deslocamento do Técnico c/ Master Meter", "ida e volta", "1"),
  ];
  if (counts.meters > 0) {
    items.push(
      item(
        "Calibração volumétrica dos medidores",
        "UN.",
        String(counts.meters),
      ),
    );
  }
  if (counts.pt100 > 0 || counts.meshes > 0) {
    items.push(
      item(
        "Calibração do PT100 e Malha de Temperatura",
        "UN.",
        String(counts.pt100 > 0 ? counts.pt100 : counts.meshes),
      ),
    );
  }
  if (counts.densimeters > 0) {
    items.push(
      item(
        "Calibração de Densidade e Temperatura - Coriolis",
        "UN.",
        String(counts.densimeters),
      ),
    );
  }
  return items;
}

/**
 * Monta a proposta já preenchida com o que a OS (e o cadastro do cliente)
 * sabem. O que a OS não sabe — vazões, valores — fica em branco para o
 * escritório completar.
 */
export function draftFromSeed(seed: ProposalSeed): ProposalDraft {
  const client = seed.client;
  const clientName = firstFilled(seed.clientName, client?.name);
  const site = firstFilled(seed.site, client?.site);
  const { counts, rows } = planFor(seed);
  const services: ProposalService[] = SERVICE_IDS.map((id) => ({
    id,
    title: serviceTitle(id),
    text: serviceText(id, counts),
    mode: defaultMode(id, counts),
  }));

  return {
    osId: seed.osId,
    osNumber: seed.osNumber,
    number: seed.osNumber.trim(),
    revision: "01",
    issueDate: seed.today,
    validUntil: addDaysIso(seed.today, 14),
    clientName,
    cnpj: firstFilled(seed.cnpj, client?.cnpj),
    address: client?.address ?? "",
    site,
    requester: firstFilled(client?.requester, seed.contact.name),
    phone: firstFilled(seed.contact.phone, client?.phone),
    email: firstFilled(seed.contact.email, client?.email),
    scope: defaultScope(seed, clientName, site, counts),
    services,
    counts,
    systems: rows,
    notes: "",
    truckResponsibility: `Responsabilidade de ${
      clientName || "a contratante"
    }. Será necessário um CT compartimentado à disposição durante toda a calibração;`,
    connections: "both",
    deliveryDays: "15",
    items: defaultItems(counts),
    discount: "",
    taxes: "ISS INCLUSO",
    payments: [...DEFAULT_PAYMENTS],
    signerName: "Cleber Guimarães",
    signerRole: "Diretor / Técnico em Instrumentação Industrial",
  };
}
