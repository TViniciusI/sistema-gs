import {
  ACCEPTANCE_CRITERIA,
  CONNECTION_WITH_TEXT,
  CONNECTION_WITHOUT_TEXT,
  DEFAULT_PAYMENTS,
  GS_COMPANY,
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

function blankSystemRow(): ProposalSystemRow {
  return {
    id: newRowId("sys"),
    system: "",
    product: "",
    quantity: 1,
    measureName: "",
    flow: "",
  };
}

/** A proposta começa com um sistema. Os demais entram só quando o escritório inclui. */
function planFor(_seed: ProposalSeed) {
  const counts: ProposalCounts = {
    meters: 0,
    pt100: 0,
    meshes: 0,
    densimeters: 0,
  };
  return { counts, rows: [blankSystemRow()] };
}

export function defaultDocumentTexts(input: {
  volumetric: boolean;
  temperature: boolean;
  density: boolean;
}) {
  const standards = ["Certificado acreditado dos padrões a serem utilizados;"];
  if (input.temperature) {
    standards.push(
      "Certificado rastreado do gerador de sinais e do bloco seco a serem utilizados na calibração dos PT100 e da malha de temperatura;",
    );
  }
  const instruments: string[] = [];
  if (input.volumetric) {
    instruments.push(
      "Certificado volumétrico rastreado dos medidores, com a utilização do Master Meter da GS SOLUÇÕES;",
    );
  }
  if (input.temperature) {
    instruments.push(
      "Certificado rastreado das calibrações dos sensores de temperatura e malhas;",
    );
  }
  if (input.density) {
    instruments.push("Certificado rastreado das calibrações de densidade;");
  }
  if (instruments.length === 0) {
    instruments.push("Certificados rastreados das calibrações realizadas;");
  }
  const norms: string[] = [];
  if (input.volumetric) {
    norms.push(
      "Serviço de calibração volumétrica, com base na portaria do Inmetro Nº 291, de 07 de julho de 2021;",
    );
  }
  if (input.temperature || input.density) {
    norms.push(
      "Serviço de calibração de temperatura, malha e densidade com base na norma internacional IEC 60751;",
    );
  }
  return {
    documentsStandards: standards.join("\n"),
    documentsInstruments: instruments.join("\n"),
    documentsNorms: norms.join("\n"),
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

  const docs = defaultDocumentTexts({
    volumetric: counts.meters > 0,
    temperature: counts.pt100 > 0 || counts.meshes > 0,
    density: counts.densimeters > 0,
  });

  return {
    id: "",
    status: "rascunho",
    osNumber: "",
    savedAt: "",
    clientId: seed.clientId,
    number: `P-${seed.today.replace(/-/g, "")}`,
    revision: "00",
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
    connectionWithoutText: CONNECTION_WITHOUT_TEXT,
    connectionWithText: CONNECTION_WITH_TEXT,
    deliveryDays: "15",
    criteriaVolumetricTitle: "Calibração Volumétrica",
    criteriaVolumetric: ACCEPTANCE_CRITERIA.volumetric,
    criteriaDensityTitle: "Calibração de Densidade",
    criteriaDensity: ACCEPTANCE_CRITERIA.density,
    criteriaTemperatureTitle: "Calibração de Temperatura / Malha de Temperatura",
    criteriaTemperature: ACCEPTANCE_CRITERIA.temperature,
    bank: GS_COMPANY.bank,
    bankCode: GS_COMPANY.bankCode,
    bankAccount: GS_COMPANY.bankAccount,
    bankAgency: GS_COMPANY.bankAgency,
    pix: GS_COMPANY.pix,
    documentsStandards: docs.documentsStandards,
    documentsInstruments: docs.documentsInstruments,
    documentsNorms: docs.documentsNorms,
    items: defaultItems(counts),
    discount: "",
    taxes: "ISS INCLUSO",
    payments: [...DEFAULT_PAYMENTS],
    signerName: "Cleber Guimarães",
    signerRole: "Diretor / Técnico em Instrumentação Industrial",
  };
}

function textOr(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value : fallback;
}

/** Completa propostas antigas que ainda não tinham os textos editáveis. */
export function normalizeProposalDraft(
  raw: Partial<ProposalDraft>,
  seed: ProposalSeed,
): ProposalDraft {
  const base = draftFromSeed(seed);
  const merged: ProposalDraft = {
    ...base,
    ...raw,
    clientId: seed.clientId,
    counts: { ...base.counts, ...(raw.counts || {}) },
    services: Array.isArray(raw.services) ? raw.services : base.services,
    systems:
      Array.isArray(raw.systems) && raw.systems.length > 0
        ? raw.systems.map((row) => ({
            ...row,
            measureName:
              typeof row.measureName === "string" ? row.measureName : "",
            flow: typeof row.flow === "string" ? row.flow : "",
          }))
        : base.systems,
    items: Array.isArray(raw.items) ? raw.items : base.items,
    payments: Array.isArray(raw.payments) ? raw.payments : base.payments,
  };
  return {
    ...merged,
    id: textOr(raw.id, merged.id),
    status:
      raw.status === "aguardando" || raw.status === "aprovada"
        ? raw.status
        : "rascunho",
    osNumber: typeof raw.osNumber === "string" ? raw.osNumber : "",
    savedAt: typeof raw.savedAt === "string" ? raw.savedAt : "",
    revision: textOr(raw.revision, "00"),
    connectionWithoutText: textOr(
      raw.connectionWithoutText,
      CONNECTION_WITHOUT_TEXT,
    ),
    connectionWithText: textOr(raw.connectionWithText, CONNECTION_WITH_TEXT),
    criteriaVolumetricTitle: textOr(
      raw.criteriaVolumetricTitle,
      base.criteriaVolumetricTitle,
    ),
    criteriaVolumetric: textOr(raw.criteriaVolumetric, base.criteriaVolumetric),
    criteriaDensityTitle: textOr(
      raw.criteriaDensityTitle,
      base.criteriaDensityTitle,
    ),
    criteriaDensity: textOr(raw.criteriaDensity, base.criteriaDensity),
    criteriaTemperatureTitle: textOr(
      raw.criteriaTemperatureTitle,
      base.criteriaTemperatureTitle,
    ),
    criteriaTemperature: textOr(
      raw.criteriaTemperature,
      base.criteriaTemperature,
    ),
    bank: textOr(raw.bank, base.bank),
    bankCode: textOr(raw.bankCode, base.bankCode),
    bankAccount: textOr(raw.bankAccount, base.bankAccount),
    bankAgency: textOr(raw.bankAgency, base.bankAgency),
    pix: textOr(raw.pix, base.pix),
    documentsStandards: textOr(raw.documentsStandards, base.documentsStandards),
    documentsInstruments: textOr(
      raw.documentsInstruments,
      base.documentsInstruments,
    ),
    documentsNorms:
      typeof raw.documentsNorms === "string"
        ? raw.documentsNorms
        : base.documentsNorms,
  };
}
