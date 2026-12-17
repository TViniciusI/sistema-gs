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
  defaultDocumentLists,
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
  const summed: ProposalCounts = {
    meters: 0,
    pt100: 0,
    meshes: 0,
    densimeters: 0,
  };
  const rows: ProposalSystemRow[] = [];
  for (const system of seed.client.systems) {
    summed.meters += system.meters;
    summed.pt100 += system.pt100;
    summed.meshes += system.meshes;
    summed.densimeters += system.densimeters;
    const lines = system.lines?.length
      ? system.lines
      : system.meters > 0
        ? [{ system: system.label, product: "", quantity: system.meters }]
        : [];
    for (const line of lines) {
      rows.push({
        id: newRowId("sys"),
        system: line.system || system.label,
        product: line.product,
        quantity: Math.max(1, line.quantity || 1),
        flow: "",
      });
    }
  }
  const catalog = seed.client.catalogCounts;
  const counts: ProposalCounts = catalog
    ? {
        meters: catalog.meters,
        pt100: catalog.pt100,
        meshes: catalog.meshes,
        densimeters: catalog.densimeters,
      }
    : summed;
  return { counts, rows };
}

function planFor(seed: ProposalSeed) {
  return planFromClient(seed);
}

function countsEqual(a: ProposalCounts, b: ProposalCounts): boolean {
  return (
    a.meters === b.meters &&
    a.pt100 === b.pt100 &&
    a.meshes === b.meshes &&
    a.densimeters === b.densimeters
  );
}

/** Soma antiga: cada produto do mesmo instrumento entrava de novo. */
export function catalogSummedCounts(seed: ProposalSeed): ProposalCounts {
  const summed: ProposalCounts = {
    meters: 0,
    pt100: 0,
    meshes: 0,
    densimeters: 0,
  };
  for (const system of seed.client.systems) {
    summed.meters += system.meters;
    summed.pt100 += system.pt100;
    summed.meshes += system.meshes;
    summed.densimeters += system.densimeters;
  }
  return summed;
}

export function applyProposalCounts(
  seed: ProposalSeed,
  current: ProposalDraft,
  counts: ProposalCounts,
): ProposalDraft {
  const prev = current.counts;
  const syncQty = (item: ProposalItem, was: number, next: number) => {
    const qty = Number(String(item.quantity).replace(",", "."));
    if (!item.quantity.trim() || qty === was) {
      return { ...item, quantity: next > 0 ? String(next) : "" };
    }
    return item;
  };
  const clientName = current.clientName;
  const site = current.site;
  return {
    ...current,
    counts,
    scope:
      current.scope === defaultScope(seed, clientName, site, prev)
        ? defaultScope(seed, clientName, site, counts)
        : current.scope,
    services: current.services.map((service) =>
      service.text === serviceText(service.id, prev)
        ? { ...service, text: serviceText(service.id, counts) }
        : service,
    ),
    items: current.items.map((item) => {
      const desc = item.description.toLowerCase();
      if (desc.includes("volumétr") || desc.includes("volumetr")) {
        return syncQty(item, prev.meters, counts.meters);
      }
      if (desc.includes("pt100") || desc.includes("malha")) {
        const was = prev.pt100 > 0 ? prev.pt100 : prev.meshes;
        const next = counts.pt100 > 0 ? counts.pt100 : counts.meshes;
        return syncQty(item, was, next);
      }
      if (desc.includes("densidade") || desc.includes("densím")) {
        return syncQty(item, prev.densimeters, counts.densimeters);
      }
      return item;
    }),
  };
}

function systemKey(value: string): string {
  return value.trim().toLowerCase();
}

/** Mantém vazões já digitadas ao puxar de novo as linhas do cadastro. */
export function systemsWithPreservedFlows(
  previous: ProposalSystemRow[],
  next: ProposalSystemRow[],
): ProposalSystemRow[] {
  const exact = new Map<string, string>();
  const bySystem = new Map<string, string>();
  const systemHasProduct = new Set<string>();
  for (const row of previous) {
    const system = systemKey(row.system);
    if (row.product.trim()) systemHasProduct.add(system);
    const flow = row.flow.trim();
    if (!flow) continue;
    exact.set(`${system}|${systemKey(row.product)}`, row.flow);
    if (!bySystem.has(system)) bySystem.set(system, row.flow);
  }
  return next.map((row) => {
    const system = systemKey(row.system);
    const flow =
      exact.get(`${system}|${systemKey(row.product)}`) ||
      (!systemHasProduct.has(system) ? bySystem.get(system) : "") ||
      "";
    return flow ? { ...row, flow } : row;
  });
}

/**
 * Rascunho antigo gravou a soma por produto. Se as quantidades ainda
 * forem essa soma, troca pelas quantidades do instrumento no cadastro.
 */
export function reconcileSavedProposal(
  saved: ProposalDraft,
  seed: ProposalSeed,
): ProposalDraft {
  const catalog = seed.client.catalogCounts;
  if (!catalog) return saved;
  const inflated = catalogSummedCounts(seed);
  if (!countsEqual(saved.counts, inflated)) return saved;
  if (countsEqual(saved.counts, catalog)) return saved;
  const fresh = draftFromSeed(seed);
  const next = applyProposalCounts(seed, saved, fresh.counts);
  return {
    ...next,
    systems: systemsWithPreservedFlows(saved.systems, fresh.systems),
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

export function defaultScope(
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
  const docs = defaultDocumentLists({ services });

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
    objectives: GS_OBJECTIVES.join("\n"),
    mission: GS_MISSION,
    vision: GS_VISION,
    qualityPolicy: GS_QUALITY_POLICY,
    connectionsWithoutText: DEFAULT_CONNECTIONS_WITHOUT,
    connectionsWithText: DEFAULT_CONNECTIONS_WITH,
    conclusionP1: DEFAULT_CONCLUSION_P1,
    conclusionP2: DEFAULT_CONCLUSION_P2,
    conclusionThanks: DEFAULT_CONCLUSION_THANKS,
    documentsStandards: docs.standards,
    documentsInstruments: docs.instruments,
    documentsNorms: docs.norms,
    signerName: "Cleber Guimarães",
    signerRole: "Diretor / Técnico em Instrumentação Industrial",
  };
}
