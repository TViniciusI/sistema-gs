/**
 * Confere os certificados (slots) da OS contra o cadastro ATUAL do cliente.
 *
 * Quando um sistema é recadastrado (ids novos), o GS Campo mantém os slots
 * velhos na OS e passa a criar slots novos para o mesmo medidor: a OS fica
 * com "FT-30" (cadastro velho) e "FT 30" (cadastro novo) ao mesmo tempo, e a
 * calibração feita no slot velho sai com TAG/N/S/local antigos.
 *
 * Funções puras sobre os registros crus da planilha (sem imports) para
 * poderem ser exercitadas direto com Node.
 */

type Rec = Record<string, unknown>;

function text(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

/** "FT-30", "ft 30" e "FT30" são a mesma TAG. */
export function tagKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function splitProducts(value: string): string[] {
  return value
    .split(/[,;|/]/)
    .map((p) => p.trim())
    .filter(Boolean);
}

const ROLE_LABEL: Record<string, string> = {
  meter: "Medidor",
  pt100: "PT100",
  mesh: "Malha",
  densimeter: "Densímetro",
  transmitter: "Transmissor",
};

export type CatalogInstrument = {
  id: string;
  role: string;
  tag: string;
  serialNumber: string;
  manufacturer: string;
  model: string;
  equipmentType: string;
  workingPrinciple: string;
  dimensions: string;
  products: string[];
  system: {
    id: string;
    tag: string;
    assemblyTag: string;
    systemType: string;
    installLocation: string;
    kind: string;
    manufacturer: string;
    model: string;
    serialNumber: string;
  };
};

export function catalogInstruments(systems: unknown): CatalogInstrument[] {
  if (!Array.isArray(systems)) return [];
  const out: CatalogInstrument[] = [];
  for (const sys of systems) {
    if (!sys || typeof sys !== "object") continue;
    const s = sys as Rec;
    const system = {
      id: text(s.id),
      tag: text(s.tag),
      assemblyTag: text(s.assemblyTag),
      systemType: text(s.systemType),
      installLocation: text(s.installLocation),
      kind: text(s.kind),
      manufacturer: text(s.manufacturer),
      model: text(s.model),
      serialNumber: text(s.serialNumber),
    };
    const list = Array.isArray(s.instruments) ? s.instruments : [];
    for (const item of list) {
      if (!item || typeof item !== "object") continue;
      const i = item as Rec;
      const id = text(i.id);
      if (!id) continue;
      out.push({
        id,
        role: text(i.role) || "meter",
        tag: text(i.tag),
        serialNumber: text(i.serialNumber),
        manufacturer: text(i.manufacturer),
        model: text(i.model),
        equipmentType: text(i.equipmentType),
        workingPrinciple: text(i.workingPrinciple),
        dimensions: text(i.dimensions),
        products: splitProducts(text(i.product)),
        system,
      });
    }
  }
  return out;
}

/** Papel do instrumento que cada tipo de certificado calibra. */
export function roleForKind(kind: string): string {
  switch (kind) {
    case "volumetric":
    case "volumetricInverted":
      return "meter";
    case "temperature":
    case "temperatureMesh":
      return "pt100";
    case "density":
      return "densimeter";
    default:
      return "";
  }
}

export type SlotJobIdentity = {
  id: string;
  number: string;
  status: string;
  equipmentTag: string;
  serialNumber: string;
  systemTag: string;
  presetTag: string;
  fluid: string;
};

export type SlotCatalogAction = "relink" | "remove" | "none";

export type SlotCatalogIssue = {
  slotId: string;
  certificateNumber: string;
  kind: string;
  jobId: string;
  jobNumber: string;
  jobStatus: string;
  product: string;
  old: { tag: string; serialNumber: string; presetTag: string };
  replacement: CatalogInstrument | null;
  /** Slots do cadastro atual para o mesmo instrumento/produto. */
  twinSlotIds: string[];
  twinNumbers: string[];
  /** Slots gêmeos que já têm calibração própria (não removíveis). */
  calibratedTwinNumbers: string[];
  action: SlotCatalogAction;
  summary: string;
};

export type OsCatalogCheck = {
  /** false = cadastro do cliente indisponível; nada é apontado. */
  checked: boolean;
  issues: SlotCatalogIssue[];
};

function productMatches(a: string, b: string): boolean {
  return tagKey(a) === tagKey(b);
}

function findReplacement(
  slot: Rec,
  job: SlotJobIdentity | null,
  catalog: CatalogInstrument[],
): CatalogInstrument | null {
  const role = roleForKind(text(slot.kind)) || text(slot.instrumentRole);
  const pool = role ? catalog.filter((i) => i.role === role) : catalog;
  if (pool.length === 0) return null;

  const sysKey = tagKey(text(slot.systemTag) || job?.systemTag || "");
  const presetKey = tagKey(text(slot.presetTag) || job?.presetTag || "");
  const tag = tagKey(text(slot.equipmentTag) || job?.equipmentTag || "");
  const serial = (
    text(slot.serialNumber) ||
    job?.serialNumber ||
    ""
  ).toLowerCase();
  const product = text(slot.product) || job?.fluid || "";

  const pick = (hits: CatalogInstrument[]): CatalogInstrument | null => {
    if (hits.length === 1) return hits[0];
    if (hits.length === 0) return null;
    const byTag = tag ? hits.filter((i) => tagKey(i.tag) === tag) : [];
    if (byTag.length === 1) return byTag[0];
    const bySerial = serial
      ? hits.filter((i) => i.serialNumber.toLowerCase() === serial)
      : [];
    if (bySerial.length === 1) return bySerial[0];
    const byProduct = product
      ? hits.filter((i) => i.products.some((p) => productMatches(p, product)))
      : [];
    if (byProduct.length === 1) return byProduct[0];
    return null;
  };

  // O sistema (SKID/preset) manda: no cadastro velho o mesmo medidor podia
  // estar como FT-30/FT-31 (uma linha por produto), e "FT-31" casaria com o
  // medidor de outro SKID se a TAG fosse olhada primeiro.
  if (sysKey || presetKey) {
    const bySystem = pool.filter((i) => {
      const sysOk = sysKey && tagKey(i.system.tag) === sysKey;
      const presetOk = presetKey && tagKey(i.system.assemblyTag) === presetKey;
      return sysOk || presetOk;
    });
    const systems = new Set(bySystem.map((i) => i.system.id));
    if (systems.size > 1) {
      const both = bySystem.filter(
        (i) =>
          (!sysKey || tagKey(i.system.tag) === sysKey) &&
          (!presetKey || tagKey(i.system.assemblyTag) === presetKey),
      );
      if (new Set(both.map((i) => i.system.id)).size === 1) return pick(both);
      return null;
    }
    if (bySystem.length > 0) return pick(bySystem);
  }
  if (!tag) return null;
  const byTag = pool.filter((i) => tagKey(i.tag) === tag);
  return byTag.length === 1 ? byTag[0] : null;
}

function slotProductFor(
  slot: Rec,
  job: SlotJobIdentity | null,
  inst: CatalogInstrument,
): string {
  const current = text(slot.product) || job?.fluid || "";
  if (inst.products.length === 1) return current || inst.products[0];
  return current;
}

function sameUse(
  inst: CatalogInstrument,
  productA: string,
  productB: string,
): boolean {
  // PT100/densímetro do SKID atendem todos os produtos: um slot por instrumento.
  if (inst.role !== "meter" || inst.products.length <= 1) return true;
  if (!productA || !productB) return true;
  return productMatches(productA, productB);
}

export function checkOsSlotsAgainstCatalog(input: {
  slots: Rec[];
  systems: unknown;
  jobForSlot: (slot: Rec) => SlotJobIdentity | null;
}): OsCatalogCheck {
  const catalog = catalogInstruments(input.systems);
  if (catalog.length === 0) return { checked: false, issues: [] };
  const byId = new Map(catalog.map((i) => [i.id, i]));
  const systemIds = new Set(catalog.map((i) => i.system.id));

  const isStale = (slot: Rec) => {
    const eq = text(slot.equipmentId);
    if (eq) return !byId.has(eq);
    const sys = text(slot.systemId);
    return Boolean(sys) && !systemIds.has(sys);
  };

  const jobs = new Map<string, SlotJobIdentity | null>();
  for (const slot of input.slots) {
    jobs.set(text(slot.id), input.jobForSlot(slot));
  }
  // jobId gravado sem o job na lista (lista atrasada): conta como calibrado.
  const hasJob = (slot: Rec) =>
    Boolean(jobs.get(text(slot.id))) || Boolean(text(slot.jobId));

  // Com calibração primeiro: elas ficam com o instrumento atual; um slot
  // velho vazio para o mesmo uso vira duplicado.
  const stale = input.slots
    .filter(isStale)
    .sort((a, b) => Number(hasJob(b)) - Number(hasJob(a)));
  const claims: {
    kind: string;
    inst: CatalogInstrument;
    product: string;
    number: string;
  }[] = [];

  const removedByRelink = new Set<string>();

  const issues: SlotCatalogIssue[] = [];
  for (const slot of stale) {
    const slotId = text(slot.id);
    const kind = text(slot.kind);
    const job = jobs.get(slotId) ?? null;
    const replacement = findReplacement(slot, job, catalog);
    const product = text(slot.product) || job?.fluid || "";
    const old = {
      tag: text(slot.equipmentTag) || job?.equipmentTag || "",
      serialNumber: text(slot.serialNumber) || job?.serialNumber || "",
      presetTag: text(slot.presetTag) || job?.presetTag || "",
    };

    const twins = replacement
      ? input.slots.filter(
          (other) =>
            text(other.id) !== slotId &&
            text(other.kind) === kind &&
            text(other.equipmentId) === replacement.id &&
            sameUse(replacement, product, text(other.product)),
        )
      : [];
    const calibratedTwins = twins.filter(hasJob);
    const freeTwins = twins.filter((t) => !hasJob(t));
    const empty = !old.tag && !old.serialNumber;
    const claimedBy = replacement
      ? claims.find(
          (c) =>
            c.kind === kind &&
            c.inst.id === replacement.id &&
            sameUse(replacement, product, c.product),
        )
      : undefined;

    let action: SlotCatalogAction = "none";
    let summary = "";
    const target = replacement
      ? [
          replacement.tag && `TAG ${replacement.tag}`,
          replacement.serialNumber && `N/S ${replacement.serialNumber}`,
          replacement.system.tag,
        ]
          .filter(Boolean)
          .join(" · ")
      : "";
    if (!job && text(slot.jobId)) {
      summary =
        "Tem calibração ligada que não consegui ler agora. Atualize a página e tente de novo.";
    } else if (job) {
      if (!replacement) {
        summary =
          "Calibração feita em instrumento que não existe mais no cadastro e sem equivalente claro. Confira o cadastro do cliente.";
      } else if (calibratedTwins.length > 0 || claimedBy) {
        const others = [
          ...calibratedTwins.map((t) => text(t.certificateNumber)),
          ...(claimedBy ? [claimedBy.number] : []),
        ];
        summary = `O cadastro atual (${target}) já tem calibração em ${others.join(
          ", ",
        )}. Confira qual vale antes de corrigir.`;
      } else {
        action = "relink";
        summary = `Calibração feita no cadastro antigo. Atualiza para ${target}${
          freeTwins.length
            ? ` e remove o duplicado vazio ${freeTwins
                .map((t) => text(t.certificateNumber))
                .join(", ")}`
            : ""
        }.`;
      }
    } else if (twins.length > 0 || claimedBy) {
      action = "remove";
      const others = [
        ...(claimedBy ? [claimedBy.number] : []),
        ...twins
          .filter((t) => !removedByRelink.has(text(t.id)))
          .map((t) => text(t.certificateNumber)),
      ];
      summary = `Duplicado sem calibração: o cadastro atual já está em ${others.join(
        ", ",
      )}.`;
    } else if (replacement) {
      action = "relink";
      summary = `Sem calibração. Atualiza para o cadastro atual (${target}).`;
    } else if (empty) {
      action = "remove";
      summary = "Slot vazio de um equipamento que não existe mais no cadastro.";
    } else {
      summary =
        "Instrumento não existe mais no cadastro e não achei equivalente. Confira o cadastro do cliente.";
    }
    if (action === "relink" && replacement) {
      for (const t of freeTwins) removedByRelink.add(text(t.id));
      claims.push({
        kind,
        inst: replacement,
        product,
        number: text(slot.certificateNumber),
      });
    }

    issues.push({
      slotId,
      certificateNumber: text(slot.certificateNumber),
      kind,
      jobId: job?.id || "",
      jobNumber: job?.number || "",
      jobStatus: job?.status || "",
      product,
      old,
      replacement,
      twinSlotIds: action === "relink" ? freeTwins.map((t) => text(t.id)) : [],
      twinNumbers: twins.map((t) => text(t.certificateNumber)),
      calibratedTwinNumbers: calibratedTwins.map((t) =>
        text(t.certificateNumber),
      ),
      action,
      summary,
    });
  }
  return { checked: true, issues };
}

/** Campos de identidade do instrumento — mesmo mapeamento do GS Campo. */
export function identityFromCatalog(
  inst: CatalogInstrument,
): Record<string, string> {
  const fields: Record<string, string> = {
    equipmentId: inst.id,
    equipmentTag: inst.tag,
    equipmentType: inst.equipmentType || ROLE_LABEL[inst.role] || "",
    manufacturer: inst.manufacturer,
    model: inst.model,
    serialNumber: inst.serialNumber,
    workingPrinciple: inst.workingPrinciple,
    installLocation: inst.system.installLocation,
    systemType: inst.system.systemType,
    systemId: inst.system.id,
    systemTag: inst.system.tag,
    assemblyKind: inst.system.kind,
    presetTag: inst.system.assemblyTag,
    presetManufacturer: inst.system.manufacturer,
    presetModel: inst.system.model,
    presetSerial: inst.system.serialNumber,
    instrumentRole: inst.role,
  };
  return fields;
}

/** Slot apontando para o instrumento do cadastro atual. */
export function relinkSlot(
  slot: Rec,
  inst: CatalogInstrument,
  job: SlotJobIdentity | null,
): Rec {
  const next: Rec = { ...slot, ...identityFromCatalog(inst) };
  next.dimensions = inst.dimensions || text(slot.dimensions);
  next.product = slotProductFor(slot, job, inst);
  if (inst.role === "pt100") {
    next.pt100Tag = inst.tag;
    next.pt100Serial = inst.serialNumber;
    next.pt100Manufacturer = inst.manufacturer;
    next.pt100Model = inst.model;
    next.pt100WorkingPrinciple = inst.workingPrinciple;
  }
  if (inst.role === "densimeter") {
    next.densimeterTag = inst.tag;
    next.densimeterSerial = inst.serialNumber;
    next.densimeterManufacturer = inst.manufacturer;
    next.densimeterModel = inst.model;
    next.densimeterWorkingPrinciple = inst.workingPrinciple;
  }
  return next;
}

/** Aplica as correções escolhidas na lista de slots da OS. */
export function applyCatalogFixes(
  slots: Rec[],
  issues: SlotCatalogIssue[],
  jobForSlot: (slot: Rec) => SlotJobIdentity | null,
): { slots: Rec[]; removed: string[]; relinked: string[] } {
  const remove = new Set<string>();
  const relink = new Map<string, SlotCatalogIssue>();
  for (const issue of issues) {
    if (issue.action === "remove") remove.add(issue.slotId);
    if (issue.action === "relink" && issue.replacement) {
      relink.set(issue.slotId, issue);
      for (const twin of issue.twinSlotIds) remove.add(twin);
    }
  }
  const out: Rec[] = [];
  const removed: string[] = [];
  const relinked: string[] = [];
  for (const slot of slots) {
    const id = text(slot.id);
    const fix = relink.get(id);
    if (fix?.replacement) {
      out.push(relinkSlot(slot, fix.replacement, jobForSlot(slot)));
      relinked.push(text(slot.certificateNumber));
      continue;
    }
    if (remove.has(id)) {
      removed.push(text(slot.certificateNumber));
      continue;
    }
    out.push(slot);
  }
  return { slots: out, removed, relinked };
}
