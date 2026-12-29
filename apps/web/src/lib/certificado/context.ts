import { certificateCalibrationDate } from "./dates";
import {
  calibrationKindFrom,
  filledGenericPoints,
  filledPoints,
  isTelemetry,
  isVolumetric,
  jsonText,
  type CalibrationJob,
} from "./job";

/**
 * Cadastro do cliente e do slot da OS, no mesmo recorte que o app usa para
 * completar o certificado (`prepareCertificateJob`, `systemForCertificate`,
 * `meterForCertificate` em `calibration_pdf.dart`).
 */

export type CertInstrument = {
  id: string;
  role: "meter" | "pt100" | "densimeter" | "mesh" | "transmitter";
  equipmentType: string;
  workingPrinciple: string;
  dimensions: string;
  manufacturer: string;
  model: string;
  serialNumber: string;
  tag: string;
  meshTag: string;
  meshManufacturer: string;
  meshModel: string;
  meshSerialNumber: string;
  meshWorkingPrinciple: string;
};

export type CertSystem = {
  id: string;
  systemType: string;
  installLocation: string;
  tag: string;
  manufacturer: string;
  model: string;
  serialNumber: string;
  assemblyTag: string;
  instruments: CertInstrument[];
};

export type CertEquipment = {
  id: string;
  systemType: string;
  serialNumber: string;
  tag: string;
  installLocation: string;
  systemId: string;
  systemTag: string;
};

export type CertClient = {
  id: string;
  name: string;
  cnpj: string;
  requester: string;
  addressLine: string;
  sites: string[];
  systems: CertSystem[];
  equipment: CertEquipment[];
};

export type CertFluid = {
  name: string;
  densityMin: string;
  densityMax: string;
  viscosityMin: string;
  viscosityMax: string;
  densityRefTemp: string;
  viscosityRefTemp: string;
};

export const FLUID_DENSITY_REF_TEMP_DEFAULT = "20 °C";
export const FLUID_VISCOSITY_REF_TEMP_DEFAULT = "40 °C";

function asMap(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};
}

const t = (v: unknown) => jsonText(v).trim();

function roleFrom(raw: string): CertInstrument["role"] {
  const value = raw.trim().toLowerCase();
  if (value.includes("malha") || value.includes("mesh")) return "mesh";
  if (value.includes("pt100") || value.includes("pt 100") || value === "pt")
    return "pt100";
  if (value.includes("dens")) return "densimeter";
  if (value.includes("transm") || value.includes("telemetr"))
    return "transmitter";
  return "meter";
}

function instrumentFrom(item: unknown): CertInstrument {
  const j = asMap(item);
  return {
    id: t(j.id),
    role: roleFrom(t(j.role ?? j.tipo ?? j.equipmentType)),
    equipmentType: t(j.equipmentType),
    workingPrinciple: t(j.workingPrinciple),
    dimensions: t(j.dimensions),
    manufacturer: t(j.manufacturer),
    model: t(j.model),
    serialNumber: t(j.serialNumber),
    tag: t(j.tag),
    meshTag: t(j.meshTag),
    meshManufacturer: t(j.meshManufacturer),
    meshModel: t(j.meshModel),
    meshSerialNumber: t(j.meshSerialNumber),
    meshWorkingPrinciple: t(j.meshWorkingPrinciple),
  };
}

export function clientFromRaw(raw: Record<string, unknown>): CertClient {
  const streetPart = [t(raw.street), t(raw.number), t(raw.complement)]
    .filter(Boolean)
    .join(", ");
  const cityPart = [t(raw.neighborhood), t(raw.city), t(raw.state)]
    .filter(Boolean)
    .join(" · ");
  const cep = t(raw.cep);
  const addressLine = [streetPart, cityPart, cep ? `CEP ${cep}` : ""]
    .filter(Boolean)
    .join(" — ");

  const sitesRaw = raw.sites;
  const sites = Array.isArray(sitesRaw)
    ? sitesRaw.map(t).filter(Boolean)
    : t(sitesRaw)
        .split("|")
        .map((s) => s.trim())
        .filter(Boolean);

  const systems = (Array.isArray(raw.systems) ? raw.systems : []).map((s) => {
    const j = asMap(s);
    return {
      id: t(j.id),
      systemType: t(j.systemType),
      installLocation: t(j.installLocation),
      tag: t(j.tag),
      manufacturer: t(j.manufacturer),
      model: t(j.model),
      serialNumber: t(j.serialNumber),
      assemblyTag: t(j.assemblyTag),
      instruments: (Array.isArray(j.instruments) ? j.instruments : []).map(
        instrumentFrom,
      ),
    } satisfies CertSystem;
  });

  const equipment = (Array.isArray(raw.equipment) ? raw.equipment : []).map(
    (e) => {
      const j = asMap(e);
      return {
        id: t(j.id),
        systemType: t(j.systemType),
        serialNumber: t(j.serialNumber),
        tag: t(j.tag),
        installLocation: t(j.installLocation),
        systemId: t(j.systemId),
        systemTag: t(j.systemTag),
      } satisfies CertEquipment;
    },
  );

  return {
    id: t(raw.id),
    name: t(raw.name),
    cnpj: t(raw.cnpj),
    requester: t(raw.requester),
    addressLine,
    sites,
    systems,
    equipment,
  };
}

export const meters = (s: CertSystem | null) =>
  s ? s.instruments.filter((i) => i.role === "meter") : [];
export const pt100s = (s: CertSystem | null) =>
  s ? s.instruments.filter((i) => i.role === "pt100") : [];
export const densimeters = (s: CertSystem | null) =>
  s ? s.instruments.filter((i) => i.role === "densimeter") : [];

/** TAG/N/S/preset: ignora maiúsculas e espaços extras. */
export const identityKey = (value: string) =>
  value.trim().toLowerCase().replace(/\s+/g, " ");

export function findClient(
  clients: CertClient[],
  job: Pick<CalibrationJob, "clientId" | "clientCnpj" | "clientName">,
): CertClient | null {
  const byId = clients.find((c) => c.id && c.id === job.clientId.trim());
  if (byId) return byId;
  const digits = job.clientCnpj.replace(/\D/g, "");
  if (digits) {
    const byCnpj = clients.find((c) => c.cnpj.replace(/\D/g, "") === digits);
    if (byCnpj) return byCnpj;
  }
  const name = identityKey(job.clientName);
  if (name) {
    return clients.find((c) => identityKey(c.name) === name) ?? null;
  }
  return null;
}

function looksLikeSystemInstallLocation(value: string): boolean {
  const k = identityKey(value);
  if (!k) return false;
  return (
    /\bilha\s*[0-9]+[a-z]?\b/.test(k) || /\bplataforma\s*[0-9]+[a-z]?\b/.test(k)
  );
}

function looksLikePostalAddress(value: string, site = ""): boolean {
  const v = value.trim();
  if (!v) return false;
  if (looksLikeSystemInstallLocation(v)) return false;
  const siteKey = identityKey(site);
  if (siteKey && identityKey(v) === siteKey) return true;
  if (/\bCEP\b/i.test(v)) return true;
  if (/\d{5}-?\d{3}/.test(v) && v.includes(",")) return true;
  return false;
}

const GENERIC_PLACES = new Set([
  "in loco",
  "inloco",
  "laboratorio",
  "laboratório",
  "lab",
  "campo",
  "oficina",
  "banco de prova",
  "bancada",
  "sem local",
  "sem local do sistema",
  "nao informado",
  "não informado",
  "n/a",
  "na",
]);

function isGenericServicePlace(value: string): boolean {
  const compact = identityKey(value)
    .replace(/_/g, " ")
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return compact === "" || GENERIC_PLACES.has(compact);
}

function looksLikeClientBaseAlias(
  value: string,
  opts: {
    site: string;
    client: CertClient | null;
    clientName: string;
    serviceRequester: string;
  },
): boolean {
  const v = identityKey(value);
  if (!v) return false;
  if (looksLikeSystemInstallLocation(value)) return false;
  if (looksLikePostalAddress(value, opts.site)) return true;

  const matchesAliasSource = (raw: string) => {
    for (const part of raw.split(/[-–|/]/)) {
      const p = identityKey(part);
      if (p.length >= 3 && p === v) return true;
    }
    return identityKey(raw) === v;
  };

  if (opts.client) {
    for (const s of opts.client.sites) {
      if (looksLikeSystemInstallLocation(s)) continue;
      if (identityKey(s) === v) return true;
    }
    if (matchesAliasSource(opts.client.name)) return true;
    if (
      opts.client.requester.trim() &&
      matchesAliasSource(opts.client.requester)
    )
      return true;
  }
  if (opts.clientName.trim() && matchesAliasSource(opts.clientName))
    return true;
  if (opts.serviceRequester.trim() && matchesAliasSource(opts.serviceRequester))
    return true;
  return false;
}

export function installLocationLooksLikePresetTag(
  job: CalibrationJob,
  raw?: string,
): boolean {
  const loc = identityKey(raw ?? job.installLocation);
  if (!loc) return false;
  const preset = identityKey(job.presetTag);
  if (preset && loc === preset) return true;
  const tag = identityKey(job.equipmentTag);
  return Boolean(tag && loc === tag);
}

export function isUsefulSystemLocal(
  value: string,
  opts: {
    site: string;
    client: CertClient | null;
    clientName: string;
    serviceRequester: string;
  },
): boolean {
  const v = value.trim();
  if (!v) return false;
  if (looksLikePostalAddress(v, opts.site)) return false;
  if (isGenericServicePlace(v)) return false;
  return !looksLikeClientBaseAlias(v, opts);
}

export function islandTokenFromLabel(raw: string): string | null {
  const text = identityKey(raw);
  if (!text) return null;
  const ilha = /\bilha\s*([0-9]+[a-z]?)\b/.exec(text);
  if (ilha) return ilha[1];
  const plataforma = /\bplataforma\s*([0-9]+[a-z]?)\b/.exec(text);
  if (plataforma) return plataforma[1];
  const suffix = /\b(?:fiq|ft|te|de|tt|ti|pt)\s*([0-9]+[a-z]?)\b/.exec(text);
  return suffix ? suffix[1] : null;
}

function normalizeInstallLocationLabel(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, " ")
    .replace(
      /\bilha\s*([0-9]+[a-z]?)\b/gi,
      (_, n: string) => `ILHA ${n.toUpperCase()}`,
    )
    .replace(
      /\bplataforma\s*([0-9]+[a-z]?)\b/gi,
      (_, n: string) => `PLATAFORMA ${n.toUpperCase()}`,
    );
}

function inferInstallLocationFromInstrumentLabels(
  job: CalibrationJob,
): string | null {
  for (const raw of [job.serialNumber, job.presetTag, job.equipmentTag]) {
    const m = /\bilha\s*[0-9]+[a-z]?\b/i.exec(raw);
    if (m) return normalizeInstallLocationLabel(m[0]);
  }
  for (const raw of [job.presetTag, job.equipmentTag]) {
    const m = /\b(?:fiq|ft|te|de|tt|ti)\s*([0-9]+[a-z])\b/.exec(
      identityKey(raw),
    );
    if (m) return `ILHA ${m[1].toUpperCase()}`;
  }
  return null;
}

function uniqueSystem(hits: CertSystem[]): CertSystem | null {
  let found: CertSystem | null = null;
  for (const s of hits) {
    if (found && found.id !== s.id) return null;
    found = s;
  }
  return found;
}

function localOpts(job: CalibrationJob, client: CertClient | null) {
  return {
    site: job.site,
    client,
    clientName: job.clientName,
    serviceRequester: job.serviceRequester,
  };
}

function isRealSystemLocal(
  job: CalibrationJob,
  raw: string,
  client: CertClient | null,
): boolean {
  return (
    isUsefulSystemLocal(raw, localOpts(job, client)) &&
    !installLocationLooksLikePresetTag(job, raw)
  );
}

function catalogSystemInstallLocation(
  job: CalibrationJob,
  client: CertClient | null,
): string | null {
  if (!client || client.systems.length === 0) return null;
  const systems = client.systems;

  const useful = (s: CertSystem | null) =>
    s !== null && isRealSystemLocal(job, s.installLocation, client);
  const labelOf = (s: CertSystem | null) =>
    useful(s) ? normalizeInstallLocationLabel(s!.installLocation) : null;

  const byId = job.systemId.trim();
  if (byId) {
    for (const s of systems) {
      if (s.id === byId) {
        const label = labelOf(s);
        if (label) return label;
      }
    }
  }

  const preset = identityKey(job.presetTag);
  if (preset) {
    const label = labelOf(
      uniqueSystem(
        systems.filter(
          (s) =>
            identityKey(s.assemblyTag) === preset ||
            identityKey(s.tag) === preset,
        ),
      ),
    );
    if (label) return label;
  }

  const serial = identityKey(job.serialNumber);
  const tag = identityKey(job.equipmentTag);
  if (serial) {
    const label = labelOf(
      uniqueSystem(
        systems.filter((s) =>
          s.instruments.some((i) => identityKey(i.serialNumber) === serial),
        ),
      ),
    );
    if (label) return label;
  }
  if (tag) {
    const label = labelOf(
      uniqueSystem(
        systems.filter((s) =>
          s.instruments.some((i) => identityKey(i.tag) === tag),
        ),
      ),
    );
    if (label) return label;
  }

  if (serial) {
    const fromSystems: CertSystem[] = [];
    const seen = new Set<string>();
    for (const item of client.equipment) {
      if (identityKey(item.serialNumber) !== serial) continue;
      const sid = item.systemId.trim();
      if (!sid || seen.has(sid)) continue;
      seen.add(sid);
      for (const s of systems) if (s.id === sid) fromSystems.push(s);
    }
    const fromEq = labelOf(uniqueSystem(fromSystems));
    if (fromEq) return fromEq;
    const locs = new Set(
      client.equipment
        .filter((i) => identityKey(i.serialNumber) === serial)
        .map((i) => normalizeInstallLocationLabel(i.installLocation))
        .filter((loc) => isRealSystemLocal(job, loc, client)),
    );
    if (locs.size === 1) return [...locs][0];
  }

  const tokens = new Set(
    [job.presetTag, job.equipmentTag, job.serialNumber]
      .map(islandTokenFromLabel)
      .filter((v): v is string => v !== null),
  );
  for (const token of tokens) {
    const hits = new Set<string>();
    for (const s of systems) {
      if (!useful(s)) continue;
      if (islandTokenFromLabel(s.installLocation) === token) {
        hits.add(normalizeInstallLocationLabel(s.installLocation));
      }
      if (
        islandTokenFromLabel(s.assemblyTag) === token ||
        islandTokenFromLabel(s.tag) === token
      ) {
        hits.add(normalizeInstallLocationLabel(s.installLocation));
      }
    }
    if (hits.size === 1) return [...hits][0];
  }
  return null;
}

export function resolveCertificateInstallLocation(
  job: CalibrationJob,
  client: CertClient | null,
  systemLocal = "",
  equipmentLocal = "",
): string {
  const catalog = catalogSystemInstallLocation(job, client)?.trim() ?? "";
  if (isRealSystemLocal(job, catalog, client)) return catalog;

  for (const candidate of [systemLocal, equipmentLocal]) {
    if (isRealSystemLocal(job, candidate, client)) {
      return normalizeInstallLocationLabel(candidate);
    }
  }

  const own = job.installLocation.trim();
  if (isRealSystemLocal(job, own, client))
    return normalizeInstallLocationLabel(own);

  const inferred = inferInstallLocationFromInstrumentLabels(job);
  if (inferred && isRealSystemLocal(job, inferred, client)) return inferred;
  return "";
}

export function systemForCertificate(
  job: CalibrationJob,
  client: CertClient | null,
): CertSystem | null {
  if (!client) return null;
  const { systems, equipment } = client;
  const serial = identityKey(job.serialNumber);
  const tag = identityKey(job.equipmentTag);
  const preset = identityKey(job.presetTag);

  if (serial) {
    const hit = uniqueSystem(
      systems.filter((s) =>
        s.instruments.some((i) => identityKey(i.serialNumber) === serial),
      ),
    );
    if (hit) return hit;
  }
  if (tag) {
    const hit = uniqueSystem(
      systems.filter((s) =>
        s.instruments.some((i) => identityKey(i.tag) === tag),
      ),
    );
    if (hit) return hit;
  }
  if (preset) {
    const hit = uniqueSystem(
      systems.filter(
        (s) =>
          identityKey(s.assemblyTag) === preset ||
          identityKey(s.tag) === preset,
      ),
    );
    if (hit) return hit;
  }

  let matched: CertEquipment | null = null;
  if (serial) {
    matched =
      equipment.find((i) => identityKey(i.serialNumber) === serial) ?? null;
  }
  if (!matched && tag) {
    let onlyTag: CertEquipment | null = null;
    for (const item of equipment) {
      if (identityKey(item.tag) !== tag) continue;
      if (onlyTag && onlyTag.systemId.trim() !== item.systemId.trim()) {
        onlyTag = null;
        break;
      }
      onlyTag = item;
    }
    matched = onlyTag;
  }
  const byId = (id: string) => {
    const needle = id.trim();
    return needle ? (systems.find((s) => s.id === needle) ?? null) : null;
  };
  const fromEquipment = byId(matched?.systemId ?? "");
  if (fromEquipment) return fromEquipment;

  const stored = byId(job.systemId);
  if (stored) {
    const assembly = identityKey(stored.assemblyTag);
    if (!preset || !assembly || assembly === preset) return stored;
  }

  const token =
    islandTokenFromLabel(job.presetTag) ??
    islandTokenFromLabel(job.equipmentTag) ??
    islandTokenFromLabel(job.serialNumber);
  if (token) {
    const hit = uniqueSystem(
      systems.filter(
        (s) =>
          islandTokenFromLabel(s.installLocation) === token ||
          islandTokenFromLabel(s.assemblyTag) === token ||
          islandTokenFromLabel(s.tag) === token,
      ),
    );
    if (hit) return hit;
  }

  const local = identityKey(resolveCertificateInstallLocation(job, client));
  if (local) {
    const atPlace = systems.filter(
      (s) => identityKey(s.installLocation) === local,
    );
    if (atPlace.length === 1) return atPlace[0];
  }
  return null;
}

export function meterForCertificate(
  system: CertSystem | null,
  job: CalibrationJob,
): CertInstrument | null {
  if (!system) return null;
  const list = meters(system);
  const serial = job.serialNumber.trim().toLowerCase();
  const tag = job.equipmentTag.trim().toLowerCase();
  for (const m of list) {
    if (serial && m.serialNumber.trim().toLowerCase() === serial) return m;
  }
  for (const m of list) {
    if (tag && m.tag.trim().toLowerCase() === tag) return m;
  }
  if (!serial && !tag && list.length === 1) return list[0];
  return null;
}

function meterSerialForDisplay(
  slot: Record<string, string>,
  job: CalibrationJob,
): string {
  const presetKeys = new Set(
    [slot.presetSerial, job.presetSerial]
      .map((v) => (v ?? "").trim().toLowerCase())
      .filter(Boolean),
  );
  const slotSerial = (slot.serialNumber ?? "").trim();
  const jobSerial = job.serialNumber.trim();
  if (jobSerial && !presetKeys.has(jobSerial.toLowerCase())) return jobSerial;
  if (slotSerial && !presetKeys.has(slotSerial.toLowerCase()))
    return slotSerial;
  return slotSerial;
}

/** Slot da OS só completa o que o certificado deixou vazio. */
export function jobForCertificatePrint(
  job: CalibrationJob,
  slot: Record<string, string> | null,
  client: CertClient | null,
): CalibrationJob {
  if (!slot) return job;
  const jobOrSlot = (a: string, b: string | undefined) =>
    a.trim() ? a.trim() : (b ?? "").trim();

  const preferInstallLocation = () => {
    const fromJob = job.installLocation.trim();
    const fromSlot = (slot.installLocation ?? "").trim();
    const ok = (value: string) =>
      isUsefulSystemLocal(value, {
        site: job.site,
        client: null,
        clientName: job.clientName,
        serviceRequester: job.serviceRequester,
      }) && !installLocationLooksLikePresetTag(job, value);
    const jobOk = ok(fromJob);
    const slotOk = ok(fromSlot);
    if (slotOk && !jobOk) return fromSlot;
    if (jobOk) return fromJob;
    if (slotOk) return fromSlot;
    return "";
  };

  const serial = meterSerialForDisplay(slot, job);
  const tag = jobOrSlot(job.equipmentTag, slot.equipmentTag);
  const preset = jobOrSlot(job.presetTag, slot.presetTag);

  const idForEquipment = () => {
    const id = jobOrSlot(job.equipmentId, slot.equipmentId);
    if (!id || !client) return id;
    const item = client.equipment.find((e) => e.id === id);
    if (!item) return id;
    const tagKey = tag.trim().toLowerCase();
    const serialKey = serial.trim().toLowerCase();
    if (tagKey && item.tag.trim() && item.tag.trim().toLowerCase() !== tagKey)
      return "";
    if (
      serialKey &&
      item.serialNumber.trim() &&
      item.serialNumber.trim().toLowerCase() !== serialKey
    )
      return "";
    return id;
  };

  const idForSystem = () => {
    const id = jobOrSlot(job.systemId, slot.systemId);
    if (!id || !preset.trim() || !client) return id;
    const system = client.systems.find((s) => s.id === id);
    if (!system) return id;
    const assembly = system.assemblyTag.trim().toLowerCase();
    if (assembly && assembly !== preset.trim().toLowerCase()) return "";
    return id;
  };

  return {
    ...job,
    equipmentTag: tag,
    serialNumber: serial || job.serialNumber,
    manufacturer: jobOrSlot(job.manufacturer, slot.manufacturer),
    model: jobOrSlot(job.model, slot.model),
    workingPrinciple: jobOrSlot(job.workingPrinciple, slot.workingPrinciple),
    equipmentType: jobOrSlot(job.equipmentType, slot.equipmentType),
    presetTag: preset,
    presetManufacturer: jobOrSlot(
      job.presetManufacturer,
      slot.presetManufacturer,
    ),
    presetModel: jobOrSlot(job.presetModel, slot.presetModel),
    presetSerial: jobOrSlot(job.presetSerial, slot.presetSerial),
    systemType: jobOrSlot(job.systemType, slot.systemType),
    systemTag: jobOrSlot(job.systemTag, slot.systemTag),
    installLocation: preferInstallLocation(),
    fluid: jobOrSlot(job.fluid, slot.product),
    equipmentId: idForEquipment(),
    systemId: idForSystem(),
  };
}

/** Equivalente a `prepareCertificateJob` do app. */
export function prepareCertificateJob(
  original: CalibrationJob,
  slot: Record<string, string> | null,
  client: CertClient | null,
): CalibrationJob {
  let next = jobForCertificatePrint(original, slot, client);
  // Slot temp/dens com job marcado volumétrico vazio → usa o kind do slot
  // (senão o PDF omite a tabela de resultados e fica só cabeçalho/sistema).
  const slotKindRaw = (slot?.kind ?? "").trim();
  if (slotKindRaw) {
    const slotKind = calibrationKindFrom(slotKindRaw);
    if (
      isVolumetric(next) &&
      !isVolumetric({ ...next, kind: slotKind }) &&
      !isTelemetry({ ...next, kind: slotKind }) &&
      filledPoints(next).length === 0 &&
      filledGenericPoints(next).length > 0
    ) {
      next = { ...next, kind: slotKind };
    }
  }
  // Data do adesivo (labelDate) vence a data do job no PDF do certificado.
  const labelDate = (slot?.labelDate ?? "").trim();
  if (labelDate) {
    const date = certificateCalibrationDate(
      next.calibrationDate,
      labelDate,
      "",
    );
    if (date) next = { ...next, calibrationDate: date };
  }
  if (client && !next.serviceRequester.trim() && client.requester.trim()) {
    next = { ...next, serviceRequester: client.requester.trim() };
  }

  let systemLocal = "";
  let equipmentLocal = "";
  if (client) {
    const system = systemForCertificate(next, client);
    systemLocal = system?.installLocation.trim() ?? "";
    const serialKey = identityKey(next.serialNumber);
    if (serialKey) {
      for (const item of client.equipment) {
        if (identityKey(item.serialNumber) !== serialKey) continue;
        const loc = item.installLocation.trim();
        if (
          isUsefulSystemLocal(loc, localOpts(next, client)) &&
          !installLocationLooksLikePresetTag(next, loc)
        ) {
          equipmentLocal = loc;
          break;
        }
      }
    }
    const slotLocal = (slot?.installLocation ?? "").trim();
    if (
      !systemLocal &&
      isUsefulSystemLocal(slotLocal, localOpts(next, client)) &&
      !installLocationLooksLikePresetTag(next, slotLocal)
    ) {
      systemLocal = slotLocal;
    }
  }

  const local = resolveCertificateInstallLocation(
    next,
    client,
    systemLocal,
    equipmentLocal,
  );
  if (local) {
    next = { ...next, installLocation: local };
  } else if (
    !isUsefulSystemLocal(next.installLocation, localOpts(next, client)) ||
    installLocationLooksLikePresetTag(next)
  ) {
    next = { ...next, installLocation: "" };
  }
  return next;
}

export function enrichFluidFromCatalog(
  job: CalibrationJob,
  fluids: CertFluid[],
): CalibrationJob {
  const name = job.fluid.trim().toLowerCase();
  if (!name) return job;
  const hasDensity = Boolean(
    job.fluidDensityMin.trim() || job.fluidDensityMax.trim(),
  );
  const hasViscosity = Boolean(
    job.fluidViscosityMin.trim() || job.fluidViscosityMax.trim(),
  );
  if (
    hasDensity &&
    hasViscosity &&
    job.fluidDensityRefTemp.trim() &&
    job.fluidViscosityRefTemp.trim()
  ) {
    return job;
  }
  const match = fluids.find((f) => f.name.trim().toLowerCase() === name);
  if (!match) return job;
  return {
    ...job,
    fluidDensityMin: hasDensity ? job.fluidDensityMin : match.densityMin,
    fluidDensityMax: hasDensity ? job.fluidDensityMax : match.densityMax,
    fluidViscosityMin: hasViscosity
      ? job.fluidViscosityMin
      : match.viscosityMin,
    fluidViscosityMax: hasViscosity
      ? job.fluidViscosityMax
      : match.viscosityMax,
    fluidDensityRefTemp: job.fluidDensityRefTemp.trim()
      ? job.fluidDensityRefTemp
      : match.densityRefTemp,
    fluidViscosityRefTemp: job.fluidViscosityRefTemp.trim()
      ? job.fluidViscosityRefTemp
      : match.viscosityRefTemp,
    fluidReferenceTemp: job.fluidDensityRefTemp.trim()
      ? job.fluidDensityRefTemp
      : match.densityRefTemp,
  };
}
