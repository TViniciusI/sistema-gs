/** Lógica do adesivo alinhada ao app (`calibration_label_pdf.dart`). */

export type LabelSize = {
  widthMm: number;
  heightMm: number;
  label: string;
};

export const LABEL_SIZE_PRESETS: LabelSize[] = [
  { widthMm: 40, heightMm: 60, label: "40 × 60 mm" },
  { widthMm: 50, heightMm: 70, label: "50 × 70 mm" },
  { widthMm: 50, heightMm: 80, label: "50 × 80 mm" },
  { widthMm: 60, heightMm: 90, label: "60 × 90 mm" },
];

export type LabelCertItem = {
  slotId: string;
  jobId: string;
  kind: string;
  certificateNumber: string;
  serialNumber: string;
  equipmentTag: string;
  systemTag: string;
  presetTag: string;
  installLocation: string;
  /** Fluido / produto do uso (slot.product ou job.fluid). */
  product: string;
  /** dd/MM/yyyy preferencial do técnico (slot.labelDate). */
  labelDate: string;
  calibrationDate: string;
  osId: string;
};

export type LabelConjunto = {
  key: string;
  installLocation: string;
  presetTag: string;
  systemTag: string;
  product: string;
  items: LabelCertItem[];
  meter?: LabelCertItem;
  pt100?: LabelCertItem;
  densimeter?: LabelCertItem;
};

function isVolumetricKind(kind: string) {
  return kind === "volumetric" || kind === "volumetricInverted";
}

function isTempKind(kind: string) {
  return kind === "temperature" || kind === "temperatureMesh";
}

function isDensityKind(kind: string) {
  return kind === "density";
}

/** Locais de instalação distintos desta OS (plataformas etc.). */
export function uniqueLabelInstallLocations(items: LabelCertItem[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const loc = item.installLocation.trim();
    if (!loc) continue;
    const key = loc.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(loc);
  }
  return out.sort((a, b) => a.localeCompare(b, "pt-BR"));
}

function conjuntoProduct(items: LabelCertItem[]): string {
  const volumetric = items.find((i) => isVolumetricKind(i.kind));
  const fromMeter = volumetric?.product.trim();
  if (fromMeter) return fromMeter;
  for (const item of items) {
    if (item.product.trim()) return item.product.trim();
  }
  return "";
}

/** Agrupa certificados da OS por conjunto (preset / sistema / local+tag). */
export function labelConjuntos(items: LabelCertItem[]): LabelConjunto[] {
  const byKey = new Map<string, LabelCertItem[]>();
  for (const item of items) {
    const key = meterGroupKey(item);
    const list = byKey.get(key) || [];
    list.push(item);
    byKey.set(key, list);
  }
  const out: LabelConjunto[] = [];
  for (const [key, group] of byKey) {
    const sorted = [...group].sort((a, b) => {
      const byKind = kindOrder(a.kind) - kindOrder(b.kind);
      if (byKind) return byKind;
      return certOrder(a.certificateNumber) - certOrder(b.certificateNumber);
    });
    const primary = sorted[0];
    const meter = sorted.find((i) => isVolumetricKind(i.kind));
    const pt100 = sorted.find((i) => isTempKind(i.kind));
    const densimeter = sorted.find((i) => isDensityKind(i.kind));
    out.push({
      key,
      installLocation: primary.installLocation.trim(),
      presetTag:
        primary.presetTag.trim() ||
        meter?.equipmentTag.trim() ||
        primary.systemTag.trim() ||
        primary.equipmentTag.trim(),
      systemTag: primary.systemTag.trim(),
      product: conjuntoProduct(sorted),
      items: sorted,
      meter,
      pt100,
      densimeter,
    });
  }
  return out.sort((a, b) => {
    const byLoc = a.installLocation.localeCompare(b.installLocation, "pt-BR");
    if (byLoc) return byLoc;
    const byPreset = a.presetTag.localeCompare(b.presetTag, "pt-BR");
    if (byPreset) return byPreset;
    return a.product.localeCompare(b.product, "pt-BR");
  });
}

export function filterLabelConjuntos(
  conjuntos: LabelConjunto[],
  filters: { installLocation?: string; product?: string; query?: string },
): LabelConjunto[] {
  const loc = (filters.installLocation || "").trim().toLowerCase();
  const product = (filters.product || "").trim().toLowerCase();
  const query = (filters.query || "").trim().toLowerCase();
  return conjuntos.filter((c) => {
    if (loc && c.installLocation.toLowerCase() !== loc) return false;
    if (product) {
      const hit = c.product.toLowerCase().includes(product);
      if (!hit) return false;
    }
    if (!query) return true;
    const hay = [
      c.presetTag,
      c.systemTag,
      c.product,
      c.installLocation,
      ...c.items.map((i) => i.equipmentTag),
      ...c.items.map((i) => i.certificateNumber),
      ...c.items.map((i) => i.serialNumber),
    ]
      .join(" ")
      .toLowerCase();
    return hay.includes(query);
  });
}

export function uniqueConjuntoProducts(conjuntos: LabelConjunto[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const c of conjuntos) {
    const p = c.product.trim();
    if (!p) continue;
    const key = p.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(p);
  }
  return out.sort((a, b) => a.localeCompare(b, "pt-BR"));
}

export function labelServiceType(kind: string): string {
  switch (kind) {
    case "volumetric":
    case "volumetricInverted":
      return "CALIBRAÇÃO VOLUMÉTRICA";
    case "temperature":
      return "CALIBRAÇÃO DE TEMPERATURA";
    case "temperatureMesh":
      return "CALIBRAÇÃO DE MALHA DE TEMPERATURA";
    case "density":
      return "CALIBRAÇÃO DE DENSIDADE";
    case "pressure":
      return "CALIBRAÇÃO DE PRESSÃO";
    case "conductivity":
      return "CALIBRAÇÃO DE CONDUTIVIDADE";
    case "telemetry":
      return "CALIBRAÇÃO DE TELEMETRIA";
    default:
      return "CALIBRAÇÃO";
  }
}

export function labelKindShort(kind: string): string {
  switch (kind) {
    case "volumetric":
    case "volumetricInverted":
      return "Vazão";
    case "temperature":
      return "Temp.";
    case "temperatureMesh":
      return "Malha";
    case "density":
      return "Dens.";
    case "pressure":
      return "Pressão";
    case "conductivity":
      return "Cond.";
    case "telemetry":
      return "Telem.";
    default:
      return "Cert.";
  }
}

export function labelServiceTypeForItems(items: LabelCertItem[]): string {
  if (!items.length) return "CALIBRAÇÃO";
  const kinds = new Set(items.map((item) => item.kind));
  if (kinds.size === 1) return labelServiceType(items[0].kind);
  return "CALIBRAÇÃO";
}

export function labelCertificateValue(items: LabelCertItem[]): string {
  if (!items.length) return "";
  const kinds = new Set(items.map((item) => item.kind));
  const multi = kinds.size > 1;
  return items
    .map((item) => {
      const number = item.certificateNumber.trim();
      if (!number) return "";
      return multi ? `${labelKindShort(item.kind)} ${number}` : number;
    })
    .filter(Boolean)
    .join("\n");
}

export function meterGroupKey(item: LabelCertItem): string {
  const preset = item.presetTag.trim().toLowerCase();
  if (preset) return `preset:${preset}`;
  const sys = item.systemTag.trim().toLowerCase();
  if (sys) return `sys:${sys}`;
  const local = item.installLocation.trim().toLowerCase();
  const tag = item.equipmentTag.trim().toLowerCase();
  if (local && tag) return `loc:${local}|tag:${tag}`;
  const serial = item.serialNumber.trim().toLowerCase();
  if (serial) return `sn:${serial}`;
  if (tag) return `tag:${tag}`;
  return `slot:${item.slotId}`;
}

const KIND_ORDER = [
  "volumetric",
  "volumetricInverted",
  "temperature",
  "temperatureMesh",
  "density",
  "pressure",
  "conductivity",
  "telemetry",
];

function kindOrder(kind: string) {
  const idx = KIND_ORDER.indexOf(kind);
  return idx >= 0 ? idx : 100;
}

function certOrder(raw: string) {
  const match = /(\d+)(?!.*\d)/.exec(raw);
  return match ? Number(match[1]) || 0 : 0;
}

export function relatedForMeter(
  primary: LabelCertItem,
  pool: LabelCertItem[],
): LabelCertItem[] {
  const key = meterGroupKey(primary);
  return pool
    .filter((item) => meterGroupKey(item) === key)
    .sort((a, b) => {
      const byKind = kindOrder(a.kind) - kindOrder(b.kind);
      if (byKind) return byKind;
      return (
        certOrder(a.certificateNumber) - certOrder(b.certificateNumber)
      );
    });
}

export function labelsShareMeter(items: LabelCertItem[]): boolean {
  const counts = new Map<string, number>();
  for (const item of items) {
    const key = meterGroupKey(item);
    const next = (counts.get(key) || 0) + 1;
    counts.set(key, next);
    if (next >= 2) return true;
  }
  return false;
}

export function formatLabelDate(raw: string): string {
  const value = String(raw || "").trim();
  if (!value) return "";
  const dmy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);
  if (dmy) {
    return `${dmy[1].padStart(2, "0")}/${dmy[2].padStart(2, "0")}/${dmy[3]}`;
  }
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  const d = new Date(value);
  if (!Number.isNaN(d.getTime())) {
    return d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  }
  return value;
}

export function resolveLabelDate(
  item: LabelCertItem,
  override = "",
): string {
  if (override.trim()) return formatLabelDate(override);
  if (item.labelDate.trim()) return formatLabelDate(item.labelDate);
  if (item.calibrationDate.trim()) return formatLabelDate(item.calibrationDate);
  return "";
}

export function qrImageUrl(data: string, px = 240): string {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${px}x${px}&margin=0&ecc=M&data=${encodeURIComponent(data)}`;
}

/** Link público do QR — espelho de `publicCertUrl`, sem imports de server. */
export function labelPublicCertUrl(input: {
  number?: string;
  jobId?: string;
  osId?: string;
  campoBase?: string;
}): string {
  const base =
    input.campoBase?.replace(/\/$/, "") ||
    (typeof process !== "undefined"
      ? process.env.NEXT_PUBLIC_CAMPO_URL?.trim()
      : "") ||
    "https://gs-campo.netlify.app";
  const params = new URLSearchParams();
  const number = String(input.number || "").trim();
  const jobId = String(input.jobId || "").trim();
  const osId = String(input.osId || "").trim();
  if (number) params.set("n", number);
  if (jobId) params.set("id", jobId);
  if (osId) params.set("os", osId);
  if (!jobId && !(number && osId)) return `${base}/c`;
  return `${base}/c?${params.toString()}`;
}
