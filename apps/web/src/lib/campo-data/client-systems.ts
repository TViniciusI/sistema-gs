/** Sistemas e instrumentos do cliente — mesmo formato do app (ClientSystem / ClientInstrument). */

export type ClientInstrumentRole =
  | "meter"
  | "pt100"
  | "densimeter"
  | "transmitter"
  | "mesh";

export type ClientInstrument = {
  id: string;
  role: ClientInstrumentRole;
  equipmentType: string;
  workingPrinciple: string;
  dimensions: string;
  manufacturer: string;
  model: string;
  serialNumber: string;
  tag: string;
  product: string;
  meshTag: string;
  meshEquipmentType: string;
  meshManufacturer: string;
  meshModel: string;
  meshSerialNumber: string;
  meshWorkingPrinciple: string;
};

export type ClientAssemblyKind =
  | "preset"
  | "transmitter"
  | "presetAndTransmitter"
  | "pt100"
  | "densimeter"
  | "mesh";

export type ClientSystemDraft = {
  id: string;
  systemType: string;
  installLocation: string;
  tag: string;
  kind: ClientAssemblyKind;
  manufacturer: string;
  model: string;
  serialNumber: string;
  assemblyTag: string;
  instruments: ClientInstrument[];
};

const ROLE_LABEL: Record<ClientInstrumentRole, string> = {
  meter: "Medidor",
  pt100: "PT100",
  densimeter: "Densímetro",
  transmitter: "Transmissor",
  mesh: "Malha de temperatura",
};

export function instrumentRoleLabel(role: ClientInstrumentRole): string {
  return ROLE_LABEL[role];
}

function text(value: unknown): string {
  return value == null ? "" : String(value).trim();
}

export function newInstrumentId(role: ClientInstrumentRole): string {
  return `web-${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${role}`;
}

export function emptyInstrument(role: ClientInstrumentRole): ClientInstrument {
  return {
    id: newInstrumentId(role),
    role,
    equipmentType: role === "mesh" ? ROLE_LABEL.mesh : "",
    workingPrinciple: "",
    dimensions: "",
    manufacturer: "",
    model: "",
    serialNumber: "",
    tag: "",
    product: "",
    meshTag: "",
    meshEquipmentType: "",
    meshManufacturer: "",
    meshModel: "",
    meshSerialNumber: "",
    meshWorkingPrinciple: "",
  };
}

export function normalizeAssemblyKind(raw: unknown): ClientAssemblyKind {
  const value = text(raw).toLowerCase();
  if (value.includes("preset") && (value.includes("transm") || value.includes(" e "))) {
    return "presetAndTransmitter";
  }
  if (value.includes("presetandtransmitter") || value === "preset_and_transmitter") {
    return "presetAndTransmitter";
  }
  if (value.includes("preset")) return "preset";
  if (value.includes("dens")) return "densimeter";
  if (value.includes("malha") || value.includes("mesh")) return "mesh";
  if (value.includes("pt100") || value.includes("pt 100") || value === "pt") {
    return "pt100";
  }
  return "transmitter";
}

function normalizeRole(raw: unknown): ClientInstrumentRole {
  const value = text(raw).toLowerCase();
  if (value.includes("malha") || value.includes("mesh")) return "mesh";
  if (value.includes("pt100") || value.includes("pt 100") || value === "pt") {
    return "pt100";
  }
  if (value.includes("dens")) return "densimeter";
  if (value.includes("transm") || value.includes("telemetr")) return "transmitter";
  return "meter";
}

export function toInstrument(raw: unknown): ClientInstrument {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const role = normalizeRole(r.role ?? r.instrumentRole ?? r.equipmentType);
  const base = emptyInstrument(role);
  return {
    ...base,
    id: text(r.id) || base.id,
    equipmentType: text(r.equipmentType),
    workingPrinciple: text(r.workingPrinciple),
    dimensions: text(r.dimensions),
    manufacturer: text(r.manufacturer),
    model: text(r.model),
    serialNumber: text(r.serialNumber ?? r.serial),
    tag: text(r.tag ?? r.equipmentTag),
    product: text(r.product),
    meshTag: text(r.meshTag),
    meshEquipmentType: text(r.meshEquipmentType),
    meshManufacturer: text(r.meshManufacturer),
    meshModel: text(r.meshModel),
    meshSerialNumber: text(r.meshSerialNumber),
    meshWorkingPrinciple: text(r.meshWorkingPrinciple),
  };
}

function pad(
  list: ClientInstrument[],
  count: number,
  role: ClientInstrumentRole,
): ClientInstrument[] {
  const out = [...list];
  while (out.length < count) out.push(emptyInstrument(role));
  return out;
}

/**
 * Instrumentos para editar: os do próprio sistema; sem eles, as linhas planas
 * do cadastro ligadas ao sistema; sem nada, vagas vazias pelas quantidades
 * (como o app faz ao abrir um pré-cadastro).
 */
export function instrumentsForEditing(
  system: {
    id: string;
    kind: string;
    meterCount: number;
    pt100Count: number;
    densimeterCount: number;
    instruments?: unknown[];
  },
  equipment: unknown[],
): ClientInstrument[] {
  let list = (Array.isArray(system.instruments) ? system.instruments : []).map(
    toInstrument,
  );
  if (list.length === 0) {
    list = equipment
      .filter(
        (item) =>
          item &&
          typeof item === "object" &&
          text((item as Record<string, unknown>).systemId) === system.id,
      )
      .map(toInstrument);
  }
  if (list.length > 0) return list;
  const kind = normalizeAssemblyKind(system.kind);
  const out: ClientInstrument[] = [];
  if (kind === "preset" || kind === "transmitter" || kind === "presetAndTransmitter") {
    out.push(...pad([], system.meterCount, "meter"));
    out.push(...pad([], system.pt100Count, "pt100"));
    out.push(...pad([], system.densimeterCount, "densimeter"));
  } else if (kind === "pt100") {
    out.push(...pad([], Math.max(1, system.pt100Count), "pt100"));
  } else if (kind === "densimeter") {
    out.push(...pad([], Math.max(1, system.densimeterCount), "densimeter"));
  }
  if (kind === "transmitter" || kind === "presetAndTransmitter") {
    out.unshift(emptyInstrument("transmitter"));
  }
  if (kind === "mesh") out.push(emptyInstrument("mesh"));
  return out;
}

function byRole(list: ClientInstrument[], role: ClientInstrumentRole) {
  return list.filter((item) => item.role === role);
}

/** Instrumentos que entram na lista plana, na mesma ordem do app. */
export function selectableInstruments(
  kind: ClientAssemblyKind,
  list: ClientInstrument[],
): ClientInstrument[] {
  const meters = byRole(list, "meter");
  const pt100s = byRole(list, "pt100");
  const densimeters = byRole(list, "densimeter");
  const transmitters = byRole(list, "transmitter");
  const meshes = byRole(list, "mesh");
  switch (kind) {
    case "preset":
      return [...meters, ...pt100s, ...densimeters];
    case "presetAndTransmitter":
      return [...meters, ...pt100s, ...densimeters, ...transmitters];
    case "transmitter":
      return [...transmitters, ...meters, ...pt100s, ...densimeters];
    case "pt100":
      return pt100s.length ? pt100s : list;
    case "densimeter":
      return densimeters.length ? densimeters : list;
    case "mesh":
      return meshes.length ? meshes : list;
  }
}

function hasIdentity(item: ClientInstrument): boolean {
  return Boolean(
    item.tag ||
      item.serialNumber ||
      item.manufacturer ||
      item.model ||
      item.product,
  );
}

/** Registro do sistema como o app grava (`ClientSystem.toJson`). */
export function systemRecord(draft: ClientSystemDraft): Record<string, unknown> {
  const kind = draft.kind;
  const instruments = draft.instruments.map((item) => ({
    ...item,
    equipmentType: item.equipmentType.trim() || ROLE_LABEL[item.role],
  }));
  return {
    id: draft.id,
    systemType: draft.systemType.trim(),
    installLocation: draft.installLocation.trim(),
    tag: draft.tag.trim(),
    kind,
    manufacturer: draft.manufacturer.trim(),
    model: draft.model.trim(),
    serialNumber: draft.serialNumber.trim(),
    assemblyTag: draft.assemblyTag.trim(),
    meterCount: byRole(instruments, "meter").length,
    pt100Count: byRole(instruments, "pt100").length,
    densimeterCount: byRole(instruments, "densimeter").length,
    meshCount: byRole(instruments, "mesh").length,
    instruments,
  };
}

/** Linhas planas (`equipment`) do sistema — só instrumentos já identificados. */
export function flatRowsForSystem(
  draft: ClientSystemDraft,
): Record<string, unknown>[] {
  return selectableInstruments(draft.kind, draft.instruments)
    .filter(hasIdentity)
    .map((item) => ({
      id: item.id,
      systemType: draft.systemType.trim(),
      equipmentType: item.equipmentType.trim() || ROLE_LABEL[item.role],
      quantity: 1,
      workingPrinciple: item.workingPrinciple,
      dimensions: item.dimensions,
      manufacturer: item.manufacturer,
      model: item.model,
      serialNumber: item.serialNumber,
      tag: item.tag,
      product: item.product,
      installLocation: draft.installLocation.trim(),
      systemId: draft.id,
      systemTag: draft.tag.trim(),
      assemblyKind: draft.kind,
      presetTag: draft.assemblyTag.trim(),
      presetManufacturer: draft.manufacturer.trim(),
      presetModel: draft.model.trim(),
      presetSerial: draft.serialNumber.trim(),
      presetWorkingPrinciple: "",
      instrumentRole: item.role,
      meshTag: item.meshTag,
      meshEquipmentType: item.meshEquipmentType,
      meshManufacturer: item.meshManufacturer,
      meshModel: item.meshModel,
      meshSerialNumber: item.meshSerialNumber,
      meshWorkingPrinciple: item.meshWorkingPrinciple,
    }));
}

export function draftFromSystem(
  system: {
    id: string;
    systemType: string;
    installLocation: string;
    tag: string;
    kind: string;
    manufacturer: string;
    model: string;
    serialNumber: string;
    assemblyTag: string;
    meterCount: number;
    pt100Count: number;
    densimeterCount: number;
    instruments?: unknown[];
  },
  equipment: unknown[],
): ClientSystemDraft {
  return {
    id: system.id,
    systemType: system.systemType,
    installLocation: system.installLocation,
    tag: system.tag,
    kind: normalizeAssemblyKind(system.kind),
    manufacturer: system.manufacturer,
    model: system.model,
    serialNumber: system.serialNumber,
    assemblyTag: system.assemblyTag,
    instruments: instrumentsForEditing(system, equipment),
  };
}

const ASSEMBLY_KIND_LABEL: Record<ClientAssemblyKind, string> = {
  preset: "Preset",
  transmitter: "Transmissor",
  presetAndTransmitter: "Preset e transmissor",
  pt100: "PT100",
  densimeter: "Densímetro",
  mesh: "Malha",
};

export function assemblyKindLabel(kind: unknown): string {
  return ASSEMBLY_KIND_LABEL[normalizeAssemblyKind(kind)];
}

/** Papéis de instrumento exibidos no cadastro de cada conjunto (como o app). */
export function rolesForKind(kind: ClientAssemblyKind): ClientInstrumentRole[] {
  switch (kind) {
    case "preset":
      return ["meter", "pt100", "densimeter"];
    case "presetAndTransmitter":
      return ["transmitter", "meter", "pt100", "densimeter"];
    case "transmitter":
      return ["transmitter", "pt100", "densimeter"];
    case "pt100":
      return ["pt100"];
    case "densimeter":
      return ["densimeter"];
    case "mesh":
      return ["mesh"];
  }
}

/** Papéis com quantidade informada no conjunto; os demais são cadastrados um a um. */
export function countedRolesForKind(
  kind: ClientAssemblyKind,
): ClientInstrumentRole[] {
  switch (kind) {
    case "preset":
    case "presetAndTransmitter":
      return ["meter", "pt100", "densimeter"];
    case "transmitter":
      return ["pt100", "densimeter"];
    case "pt100":
      return ["pt100"];
    case "densimeter":
      return ["densimeter"];
    case "mesh":
      return [];
  }
}

/** Preset e transmissor têm bloco de fabricante/modelo/série/tag do conjunto. */
export function showsPresetHeader(kind: ClientAssemblyKind): boolean {
  return kind === "preset" || kind === "transmitter" || kind === "presetAndTransmitter";
}
