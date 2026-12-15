import {
  clampMeterFactorDigits,
  DEFAULT_METER_FACTOR_DIGITS,
  formatBrNumber,
  parseBrNumber,
  roundMeterFactor,
} from "./math";

export const GS_COMPANY = {
  address: "Av. Genmo Deodoro, 1893, Cremação, Belém/PA. CEP 66.040-140",
  phone: "(21) 9.9578-8574",
  email: "cleber@gssolucoestec.com.br",
  site: "https://gssolucoestec.com.br/",
  cnpj: "64.949.495/0001-82",
} as const;

export const DEFAULT_TECHNICIAN_CARGO = "Técnico em Instrumentação Industrial";

export function gsCertPrint(raw: string): string {
  let text = raw.trim();
  if (!text) return "";
  const compact = text.toLowerCase().replace(/ /g, "");
  if (
    compact === "erro" ||
    compact.startsWith("erro!") ||
    compact.includes("#erro") ||
    compact.includes("#n/d") ||
    compact.includes("#n/a") ||
    compact.includes("#ref!") ||
    compact.includes("#valor!")
  ) {
    return "";
  }
  text = text.replace(/k\s*=\s*XX/gi, "");
  text = text.replace(/Veff\s*=\s*YY/gi, "");
  text = text.replace(/\s{2,}/g, " ").trim();
  if (text.toLowerCase() === "erro") return "";
  return text;
}

export function dash(value: string): string {
  const v = value.trim();
  return v ? v : "—";
}

export function fmt(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined) return "—";
  return formatBrNumber(value, digits);
}

/** Formata Mf/fator com as casas da calibração (4 ou 5). */
export function fmtFactor(
  value: number | null | undefined,
  digits: number = DEFAULT_METER_FACTOR_DIGITS,
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  const n = clampMeterFactorDigits(digits);
  return formatBrNumber(roundMeterFactor(value, n), n);
}

/** Texto digitado do fator K → casas da calibração. */
export function fmtFactorText(
  raw: string,
  digits: number = DEFAULT_METER_FACTOR_DIGITS,
): string {
  const value = parseBrNumber(raw);
  if (value === null) return raw.trim() || "—";
  return fmtFactor(value, digits);
}

export function pct(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return `${value.toFixed(2).replace(".", ",")}%`;
}

export function withUnit(raw: string, unit: string): string {
  const value = raw.trim();
  if (!value) return "";
  if (value.toLowerCase().includes(unit.toLowerCase().replace("%ur", "ur"))) {
    return value;
  }
  return `${value} ${unit}`;
}

export function formatCnpj(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, "");
  if (digits.length === 14) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12, 14)}`;
  }
  return raw.trim();
}

export function catalogRangeLabel(min: string, max: string): string {
  const a = min.trim();
  const b = max.trim();
  if (!a && !b) return "";
  if (a && b) return `${a} – ${b}`;
  return a || b;
}

export function axisTicks(min: number, max: number, count = 5): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [-1, 0, 1];
  if (Math.abs(max - min) < 1e-9) {
    const pad = Math.abs(min) < 1e-9 ? 1 : Math.abs(min) * 0.25;
    min -= pad;
    max += pad;
  }
  const span = max - min;
  min -= span * 0.08;
  max += span * 0.08;
  const step = (max - min) / (count - 1);
  const ticks: number[] = [];
  for (let i = 0; i < count; i++) {
    const value = min + step * i;
    if (ticks.length === 0 || value > ticks[ticks.length - 1])
      ticks.push(value);
  }
  if (ticks.length === 1) ticks.push(ticks[0] + 1);
  return ticks;
}

export function foldKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Dicas de quebra para cabeçalhos de uma só palavra em colunas estreitas (o app corta no meio da
 * palavra). Com várias palavras a quebra fica nos espaços, como no app.
 */
export function softBreak(title: string): string {
  if (/\s/.test(title.trim())) return title;
  return title
    .replace(/Repetibilidade/g, "Repeti\u00ADbilidade")
    .replace(/indicação/g, "indi\u00ADcação")
    .replace(/Indicação/g, "Indi\u00ADcação")
    .replace(/Abrangência/g, "Abran\u00ADgência")
    .replace(/Correção/g, "Corre\u00ADção")
    .replace(/Incerteza/g, "Incer\u00ADteza")
    .replace(/Totalizado/g, "Totali\u00ADzado")
    .replace(/liberdade/g, "liber\u00ADdade");
}
