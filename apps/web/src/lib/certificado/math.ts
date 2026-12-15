/**
 * Port fiel de `apps/mobile/lib/core/number_pt.dart` e
 * `apps/mobile/lib/data/calibration_math.dart`. O certificado do sistema usa
 * exatamente as mesmas contas do app para sair idêntico ao PDF do celular.
 */

export function parseBrNumber(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  let text = String(raw).trim().replace(/ /g, "").replace(/%/g, "");
  if (!text) return null;

  const lastComma = text.lastIndexOf(",");
  const lastDot = text.lastIndexOf(".");

  if (lastComma >= 0 && lastDot >= 0) {
    if (lastComma > lastDot) {
      text = text.replace(/\./g, "").replace(/,/g, ".");
    } else {
      text = text.replace(/,/g, "");
    }
  } else if (lastComma >= 0) {
    const before = text.substring(0, lastComma).replace(/\./g, "");
    const after = text.substring(lastComma + 1);
    const beforeNum = dartDouble(before);
    const looksLikeThousands =
      after.length === 3 &&
      beforeNum !== null &&
      beforeNum >= 1 &&
      (after === "000" || !after.startsWith("0"));
    text = looksLikeThousands ? before + after : text.replace(/,/g, ".");
  } else if (lastDot >= 0) {
    const parts = text.split(".");
    if (
      parts.length > 1 &&
      parts[parts.length - 1].length === 3 &&
      parts.every((part) => part.length <= 3)
    ) {
      text = parts.join("");
    }
  }

  const value = dartDouble(text);
  return value !== null && Number.isFinite(value) ? value : null;
}

/** `double.tryParse` do Dart: só aceita número decimal completo. */
function dartDouble(text: string): number | null {
  const t = text.trim();
  if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

export function formatBrNumber(value: number, digits = 2): string {
  const sign = value < 0 ? "-" : "";
  const fixed = Math.abs(value).toFixed(digits);
  const [intPart, frac] = fixed.split(".");
  let out = "";
  for (let i = 0; i < intPart.length; i++) {
    const fromEnd = intPart.length - i;
    if (i > 0 && fromEnd % 3 === 0) out += ".";
    out += intPart[i];
  }
  if (digits === 0) return `${sign}${out}`;
  return `${sign}${out},${frac}`;
}

export function meterFactor(
  standardVolume: number | null,
  objectVolume: number | null,
  inverted = false,
): number | null {
  if (standardVolume === null || objectVolume === null) return null;
  if (inverted) {
    if (standardVolume === 0) return null;
    return objectVolume / standardVolume;
  }
  if (objectVolume === 0) return null;
  return standardVolume / objectVolume;
}

export function volumetricErrorPercent(
  standardVolume: number | null,
  objectVolume: number | null,
  inverted = false,
): number | null {
  const factor = meterFactor(standardVolume, objectVolume, inverted);
  if (factor === null) return null;
  return (1 - factor) * 100;
}

export function repeatabilityPercent(values: number[]): number | null {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (min === 0) return null;
  return ((max - min) / min) * 100;
}

export function linearityPercent(values: number[]): number | null {
  if (values.length < 2) return null;
  return (Math.max(...values) - Math.min(...values)) * 100;
}

export function meanOf(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function meanOrNull(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function sampleStdev(values: number[]): number | null {
  if (values.length < 2) return null;
  const mean = meanOf(values);
  let sum = 0;
  for (const value of values) {
    const delta = value - mean;
    sum += delta * delta;
  }
  return Math.sqrt(sum / (values.length - 1));
}

export function correctedMeterFactor(oldFactor: number, mean: number): number {
  return oldFactor * mean;
}

export function withinLimit(value: number | null, maxAbs: number): boolean {
  if (value === null) return false;
  return Math.abs(value) <= Math.abs(maxAbs);
}

export function formatCalibNumber(value: number | null, digits = 4): string {
  if (value === null) return "—";
  return formatBrNumber(value, digits);
}

export const DEFAULT_METER_FACTOR_DIGITS = 5;

export function clampMeterFactorDigits(raw: number | null | undefined): number {
  const digits = raw ?? DEFAULT_METER_FACTOR_DIGITS;
  // Certificado / bancada: só 4 ou 5 casas (não 6).
  if (digits < 4) return 4;
  if (digits > 5) return 5;
  return digits;
}

export function roundMeterFactor(
  raw: number,
  digits = DEFAULT_METER_FACTOR_DIGITS,
): number {
  const n = clampMeterFactorDigits(digits);
  const parsed = Number(raw.toFixed(n));
  return Number.isFinite(parsed) ? parsed : raw;
}

export function formatPercent(value: number | null, digits = 3): string {
  if (value === null) return "—";
  return `${formatBrNumber(value, digits)} %`;
}

export function parsePercentNumber(raw: string): number | null {
  return parseBrNumber(raw.replace(/%/g, ""));
}

/** Excel TINV(p, df): inverso bilateral da t de Student. */
export function excelTInv(p: number, df: number): number {
  if (!Number.isFinite(df) || df < 1) return 2;
  if (p <= 0) return Infinity;
  if (p >= 1) return 0;
  const target = 1 - p / 2;
  let lo = 0;
  let hi = 4;
  while (studentTCdf(hi, df) < target) {
    hi *= 2;
    if (hi > 1e6) return hi;
  }
  for (let i = 0; i < 70; i++) {
    const mid = (lo + hi) / 2;
    if (studentTCdf(mid, df) < target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

function studentTCdf(t: number, df: number): number {
  if (t < 0) return 1 - studentTCdf(-t, df);
  if (t === 0) return 0.5;
  const x = df / (df + t * t);
  return 1 - 0.5 * regularizedIncompleteBeta(df / 2, 0.5, x);
}

function regularizedIncompleteBeta(a: number, b: number, x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const logBt =
    logGamma(a + b) -
    logGamma(a) -
    logGamma(b) +
    a * Math.log(x) +
    b * Math.log(1 - x);
  const bt = Math.exp(logBt);
  if (x < (a + 1) / (a + b + 2)) {
    return (bt * betaContinuedFraction(a, b, x)) / a;
  }
  return 1 - (bt * betaContinuedFraction(b, a, 1 - x)) / b;
}

function betaContinuedFraction(a: number, b: number, x: number): number {
  const maxIt = 200;
  const eps = 3e-14;
  const fpMin = 1e-30;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < fpMin) d = fpMin;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= maxIt; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < fpMin) d = fpMin;
    c = 1 + aa / c;
    if (Math.abs(c) < fpMin) c = fpMin;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < fpMin) d = fpMin;
    c = 1 + aa / c;
    if (Math.abs(c) < fpMin) c = fpMin;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < eps) break;
  }
  return h;
}

function logGamma(z: number): number {
  const coeffs = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224128,
    771.3234287779073, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.984369654078991e-6, 1.5056327351493116e-7,
  ];
  if (z < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  }
  const x0 = z - 1;
  let acc = coeffs[0];
  for (let i = 1; i < coeffs.length; i++) acc += coeffs[i] / (x0 + i);
  const t = x0 + 7.5;
  return (
    0.5 * Math.log(2 * Math.PI) + (x0 + 0.5) * Math.log(t) - t + Math.log(acc)
  );
}

/** Graus efetivos do padrão na planilha GS (LOOKUP do k do certificado). */
export function veffFromStandardK(k: number): number {
  const table: Array<[number, number]> = [
    [2.0, 10000],
    [2.02, 100],
    [2.03, 80],
    [2.04, 60],
    [2.05, 50],
    [2.06, 40],
    [2.07, 35],
    [2.13, 20],
    [2.28, 10],
    [2.37, 8],
    [2.43, 7],
    [2.52, 6],
    [2.65, 5],
    [2.87, 4],
    [3.31, 3],
    [4.53, 2],
    [13.97, 1],
  ];
  let result = table[0][1];
  for (const [kk, v] of table) {
    if (k + 1e-9 >= kk) result = v;
  }
  return result;
}

export type UncertaintyBudget = {
  expandedPercent: number;
  coverageK: number;
  effectiveDof: number;
};

export function budgetULabel(b: UncertaintyBudget): string {
  return `${formatBrNumber(b.expandedPercent, 2)}%`;
}

export function budgetKLabel(b: UncertaintyBudget): string {
  return formatBrNumber(b.coverageK, 2);
}

export function budgetVeffLabel(b: UncertaintyBudget): string {
  return b.effectiveDof > 501 ? "∞" : formatCalibNumber(b.effectiveDof, 1);
}

function excelRoundUp(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.ceil(value * factor) / factor;
}

/** Orçamento EA-4/02 da planilha GS (aba Contribuições). */
export function volumetricUncertainty(input: {
  relativeVolumeErrors: number[];
  objectVolumes: number[];
  standardExpandedPercent?: number | null;
  standardK?: number;
  standardResolutionLiters?: number | null;
  instrumentResolutionLiters?: number | null;
  standardStabilityPercent?: number | null;
}): UncertaintyBudget | null {
  const meanObject = meanOrNull(input.objectVolumes);
  if (meanObject === null || meanObject <= 0) return null;

  const standardK = input.standardK ?? 2;
  const kStd = standardK <= 0 ? 2 : standardK;
  const terms: Array<{ uLiters: number; nu: number }> = [];
  let uaLiters: number | null = null;
  let uaNu: number | null = null;
  let ubLiters: number | null = null;
  let ubNu: number | null = null;

  if (input.relativeVolumeErrors.length >= 2) {
    const stdev = sampleStdev(input.relativeVolumeErrors);
    if (stdev !== null) {
      uaLiters =
        (stdev / Math.sqrt(input.relativeVolumeErrors.length)) * meanObject;
      uaNu = input.relativeVolumeErrors.length - 1;
      terms.push({ uLiters: uaLiters, nu: uaNu });
    }
  }

  const stdPct = input.standardExpandedPercent;
  if (stdPct !== null && stdPct !== undefined && stdPct > 0) {
    ubLiters = (stdPct / 100 / kStd) * meanObject;
    ubNu = kStd === 2 ? 10000 : veffFromStandardK(kStd);
    terms.push({ uLiters: ubLiters, nu: ubNu });
  }

  if (terms.length === 0) return null;

  const stdRes = input.standardResolutionLiters;
  if (stdRes !== null && stdRes !== undefined && stdRes > 0) {
    terms.push({ uLiters: stdRes / 2 / Math.sqrt(3), nu: 10000 });
  }
  const insRes = input.instrumentResolutionLiters;
  if (insRes !== null && insRes !== undefined && insRes > 0) {
    terms.push({ uLiters: insRes / 2 / 1.73, nu: 10000 });
  }
  const stab = input.standardStabilityPercent;
  if (stab !== null && stab !== undefined && stab > 0) {
    terms.push({
      uLiters: (stab * (meanObject / 100)) / Math.sqrt(3),
      nu: 10000,
    });
  }

  let uc2 = 0;
  for (const term of terms) uc2 += term.uLiters * term.uLiters;
  if (uc2 <= 0)
    return { expandedPercent: 0, coverageK: 2, effectiveDof: 10000 };

  const ucLiters = Math.sqrt(uc2);
  let veffDenom = 0;
  if (uaLiters !== null && uaNu !== null && uaNu > 0) {
    veffDenom += Math.pow(uaLiters, 4) / uaNu;
  }
  if (ubLiters !== null && ubNu !== null && ubNu > 0) {
    veffDenom += Math.pow(ubLiters, 4) / ubNu;
  }

  let veff =
    veffDenom <= 0 ? 10000 : excelRoundUp(Math.pow(ucLiters, 4) / veffDenom, 3);
  if (veff > 10000) veff = 10000;

  const k = veff > 100 ? 2 : excelTInv(0.0455, veff);
  const expandedLiters = excelRoundUp(ucLiters * k, 3);
  return {
    expandedPercent: (expandedLiters / meanObject) * 100,
    coverageK: k,
    effectiveDof: veff,
  };
}
