import {
  ACCEPTANCE_CRITERIA,
  DEFAULT_CONCLUSION_P1,
  DEFAULT_CONCLUSION_P2,
  DEFAULT_CONCLUSION_THANKS,
  DEFAULT_CONNECTIONS_WITH,
  DEFAULT_CONNECTIONS_WITHOUT,
  DEFAULT_PAYMENTS,
  GS_ABOUT,
  GS_MISSION,
  GS_OBJECTIVES,
  GS_QUALITY_POLICY,
  GS_VISION,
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

function planFromClient(seed: ProposalSeed) {
  const counts: ProposalCounts = {
    meters: 0,
    pt100: 0,
    meshes: 0,
    densimeters: 0,
  };
  const rows: ProposalSystemRow[] = [];
  for (const system of seed.client.systems) {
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
  return planFromClient(seed);
}

function defaultMode(id: ServiceId, counts: ProposalCounts): ServiceMode {
  const empty =
    counts.meters + counts.pt100 + counts.meshes + counts.densimeters === 0;
  switch (id) {
    case "volumetric":
      return counts.meters > 0 || empty ? "included" : "off";
    case "temperature":
      return counts.pt100 > 0 ? "included" : "off";
    case "temperatureMesh":
      return counts.meshes > 0 ? "included" : "off";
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
  if (counts.pt100 > 0) parts.push("calibração de PT100");
  if (counts.meshes > 0) parts.push("calibração de malha de temperatura");
  if (counts.densimeters > 0) parts.push("calibração de densidade");
  const what =
    parts.length === 0
      ? "Serviço de calibração"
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
  if (counts.pt100 > 0) {
    items.push(
      item("Calibração de PT100", "UN.", String(counts.pt100)),
    );
  }
  if (counts.meshes > 0) {
    items.push(
      item(
        "Calibração de Malha de Temperatura",
        "UN.",
        String(counts.meshes),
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
 * Monta a proposta já preenchida com o cadastro do cliente. O que o
 * cadastro não sabe — vazões, valores — fica em branco para o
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
    clientId: seed.clientId,
    number: `P-${seed.today.replace(/-/g, "")}`,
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
    acceptanceCriteria: { ...ACCEPTANCE_CRITERIA },
    coverSubtitle: "Empresa Especializada",
    aboutCompany: GS_ABOUT,
    objectives: GS_OBJECTIVES.map((item) => `● ${item}`).join("\n"),
    mission: GS_MISSION,
    vision: GS_VISION,
    qualityPolicy: GS_QUALITY_POLICY,
    connectionsWithoutText: DEFAULT_CONNECTIONS_WITHOUT,
    connectionsWithText: DEFAULT_CONNECTIONS_WITH,
    conclusionP1: DEFAULT_CONCLUSION_P1,
    conclusionP2: DEFAULT_CONCLUSION_P2,
    conclusionThanks: DEFAULT_CONCLUSION_THANKS,
    documentsStandards: "",
    documentsInstruments: "",
    documentsNorms: "",
    signerName: "Cleber Guimarães",
    signerRole: "Diretor / Técnico em Instrumentação Industrial",
    signatureMode: "electronic",
    status: "rascunho",
    updatedAt: new Date().toISOString(),
  };
}
