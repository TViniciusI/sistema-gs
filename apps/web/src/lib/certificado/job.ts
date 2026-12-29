/**
 * Port de `apps/mobile/lib/data/calibration_models.dart` (CalibrationJob e
 * dependências). Lê o JSON do gate com as mesmas regras do `fromJson` do app.
 */
import {
  DEFAULT_METER_FACTOR_DIGITS,
  UncertaintyBudget,
  clampMeterFactorDigits,
  correctedMeterFactor,
  formatBrNumber,
  linearityPercent,
  meanOrNull,
  meterFactor,
  parseBrNumber,
  parsePercentNumber,
  repeatabilityPercent,
  roundMeterFactor,
  volumetricErrorPercent,
  volumetricUncertainty,
  withinLimit,
  budgetKLabel,
  budgetULabel,
  budgetVeffLabel,
} from "./math";

export type CalibrationKind =
  | "volumetric"
  | "volumetricInverted"
  | "temperature"
  | "temperatureMesh"
  | "density"
  | "pressure"
  | "conductivity"
  | "telemetry";

export function calibrationKindFrom(raw: unknown): CalibrationKind {
  switch (raw) {
    case "volumetricInverted":
    case "volumetricaInvertida":
      return "volumetricInverted";
    case "temperature":
      return "temperature";
    case "temperatureMesh":
    case "malha":
      return "temperatureMesh";
    case "density":
      return "density";
    case "pressure":
      return "pressure";
    case "conductivity":
    case "condutividade":
      return "conductivity";
    case "telemetry":
      return "telemetry";
    default:
      return "volumetric";
  }
}

export function defaultMeasurementUnit(kind: CalibrationKind): string {
  switch (kind) {
    case "temperature":
    case "temperatureMesh":
      return "°C";
    case "density":
      return "kg/m³";
    case "pressure":
      return "bar";
    case "conductivity":
      return "µS/cm";
    case "telemetry":
      return "mm";
    default:
      return "L/min";
  }
}

export const TELEMETRY_PROCEDURE_DEFAULT =
  "Processo de calibração realizado por método direto de comparação das " +
  "medidas geradas entre o instrumento sob prova e o padrão utilizado, com " +
  "posterior apresentação dos dados. Cada padrão utilizado é inserido no " +
  "tanque de armazenamento através do bocal de medição, indicando o valor " +
  "real do processo, e neste momento, com o valor real do processo anotado, " +
  "registra-se o valor apontado pelo instrumento sob prova, conforme " +
  "orientações da ABTL, Procedimento Padrão para Aferição de Sistemas " +
  "Automáticos de Medição de Nível, Revisão n° 02, de 09/04/2013 e API MPMS " +
  "Chapter 3.1B Standard Practice for Level Measurement of Liquid " +
  "Hydrocarbons in Stationary Tanks by Automatic Tank Gauging.";

export const TELEMETRY_FIELD_CONDITIONS =
  "Atividades realizadas em campo, com os instrumentos instalados no tanque.";

export function jsonText(value: unknown): string {
  if (value === null || value === undefined) return "";
  return `${value}`.trim();
}

function num(value: unknown, fallback: number): number {
  if (typeof value === "number") return value;
  const parsed = parseBrNumber(`${value}`);
  return parsed ?? fallback;
}

function numOrNull(value: unknown): number | null {
  if (value === null || value === undefined || `${value}`.trim() === "") {
    return null;
  }
  if (typeof value === "number") return value;
  return parseBrNumber(`${value}`);
}

function int(value: unknown, fallback: number): number {
  if (typeof value === "number") return Math.trunc(value);
  const parsed = parseInt(`${value}`, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
}

function clamp(value: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, value));
}

function asMap(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asList(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export type CalibrationLimits = {
  maxRepeatabilityPct: number;
  maxVolumetricErrorPct: number;
  maxLinearityPct: number;
  maxGenericError: number | null;
};

function limitsFrom(value: unknown): CalibrationLimits {
  const json = asMap(value);
  return {
    maxRepeatabilityPct: num(json.maxRepeatabilityPct, 0.05),
    maxVolumetricErrorPct: num(json.maxVolumetricErrorPct, 0.05),
    maxLinearityPct: num(json.maxLinearityPct, 0.25),
    maxGenericError: numOrNull(json.maxGenericError),
  };
}

export type VolumeRun = {
  id: string;
  objectVolume: number | null;
  standardVolume: number | null;
  density: number | null;
  temperature: number | null;
};

export function runIsFilled(run: VolumeRun): boolean {
  return run.objectVolume !== null && run.standardVolume !== null;
}

export function runFactor(run: VolumeRun, inverted = false): number | null {
  return meterFactor(run.standardVolume, run.objectVolume, inverted);
}

export function runErrorPercent(
  run: VolumeRun,
  inverted = false,
): number | null {
  return volumetricErrorPercent(run.standardVolume, run.objectVolume, inverted);
}

export function runRelativeVolumeError(run: VolumeRun): number | null {
  const { objectVolume: o, standardVolume: s } = run;
  if (o === null || s === null || o === 0) return null;
  return (o - s) / o;
}

function runsFrom(raw: unknown): VolumeRun[] {
  return asList(raw).map((item) => {
    const json = asMap(item);
    return {
      id: jsonText(json.id),
      objectVolume: numOrNull(json.objectVolume),
      standardVolume: numOrNull(json.standardVolume),
      density: numOrNull(json.density),
      temperature: numOrNull(json.temperature),
    };
  });
}

export type RunSetResult = {
  factors: number[];
  errors: number[];
  meanFactor: number | null;
  meanError: number | null;
  worstError: number | null;
  repeatability: number | null;
  repeatabilityOk: boolean;
  errorOk: boolean;
  passed: boolean;
  complete: boolean;
};

export function evaluateRunSet(
  runs: VolumeRun[],
  limits: CalibrationLimits,
  inverted = false,
): RunSetResult {
  const filled = runs.filter(runIsFilled);
  const factors: number[] = [];
  const errors: number[] = [];
  for (const run of filled) {
    const f = runFactor(run, inverted);
    if (f !== null) factors.push(f);
    const e = runErrorPercent(run, inverted);
    if (e !== null) errors.push(e);
  }
  const rep = repeatabilityPercent(factors);
  let worst: number | null = null;
  for (const error of errors) {
    if (worst === null || Math.abs(error) > Math.abs(worst)) worst = error;
  }
  const repOk = withinLimit(rep, limits.maxRepeatabilityPct);
  const errOk =
    errors.length > 0 &&
    errors.every((error) => withinLimit(error, limits.maxVolumetricErrorPct));
  const complete = filled.length >= 2 && filled.length === runs.length;
  return {
    factors,
    errors,
    meanFactor: meanOrNull(factors),
    meanError: meanOrNull(errors),
    worstError: worst,
    repeatability: rep,
    repeatabilityOk: repOk,
    errorOk: errOk,
    passed: complete && repOk && errOk,
    complete,
  };
}

export type ConferenceAttempt = {
  id: string;
  runs: VolumeRun[];
  meterFactorApplied: number | null;
};

export type FlowPoint = {
  id: string;
  flowRate: number | null;
  flowUnit: string;
  oldMeterFactor: number;
  verification: VolumeRun[];
  conferences: ConferenceAttempt[];
};

function flowPointFrom(item: unknown): FlowPoint {
  const json = asMap(item);
  return {
    id: jsonText(json.id),
    flowRate: numOrNull(json.flowRate),
    flowUnit: jsonText(json.flowUnit) || "L/min",
    oldMeterFactor: num(json.oldMeterFactor, 1),
    verification: runsFrom(json.verification),
    conferences: asList(json.conferences).map((c) => {
      const cj = asMap(c);
      return {
        id: jsonText(cj.id),
        runs: runsFrom(cj.runs),
        meterFactorApplied: numOrNull(cj.meterFactorApplied),
      };
    }),
  };
}

export function pointHasReadings(point: FlowPoint): boolean {
  return (
    point.verification.some(runIsFilled) ||
    point.conferences.some((c) => c.runs.some(runIsFilled))
  );
}

function completeFilled(attempt: ConferenceAttempt): boolean {
  const filled = attempt.runs.filter(runIsFilled);
  return filled.length >= 2 && filled.length === attempt.runs.length;
}

export function lastCompleteConference(
  point: FlowPoint,
): ConferenceAttempt | null {
  for (let i = point.conferences.length - 1; i >= 0; i--) {
    if (completeFilled(point.conferences[i])) return point.conferences[i];
  }
  return null;
}

export function lastConference(point: FlowPoint): ConferenceAttempt | null {
  return point.conferences.length === 0
    ? null
    : point.conferences[point.conferences.length - 1];
}

export function leftConference(point: FlowPoint): ConferenceAttempt | null {
  const complete = lastCompleteConference(point);
  if (complete) return complete;
  for (let i = point.conferences.length - 1; i >= 0; i--) {
    if (point.conferences[i].runs.some(runIsFilled))
      return point.conferences[i];
  }
  return null;
}

export function verificationResult(
  point: FlowPoint,
  limits: CalibrationLimits,
  inverted = false,
): RunSetResult {
  return evaluateRunSet(point.verification, limits, inverted);
}

export function conferenceResult(
  attempt: ConferenceAttempt,
  limits: CalibrationLimits,
  inverted = false,
): RunSetResult | null {
  if (attempt.runs.filter(runIsFilled).length === 0) return null;
  return evaluateRunSet(attempt.runs, limits, inverted);
}

export function lastConferenceResult(
  point: FlowPoint,
  limits: CalibrationLimits,
  inverted = false,
): RunSetResult | null {
  const last = lastCompleteConference(point) ?? lastConference(point);
  if (!last) return null;
  return conferenceResult(last, limits, inverted);
}

export function pointIsApproved(
  point: FlowPoint,
  limits: CalibrationLimits,
  inverted = false,
): boolean {
  const check = verificationResult(point, limits, inverted);
  if (check.passed) return true;
  const last = lastConferenceResult(point, limits, inverted);
  if (last && last.complete) return last.passed;
  return false;
}

function factorBeforeConference(
  point: FlowPoint,
  index: number,
  limits: CalibrationLimits,
  inverted: boolean,
  digits: number,
): number | null {
  const d = clampMeterFactorDigits(digits);
  if (index <= 0) {
    const mean = verificationResult(point, limits, inverted).meanFactor;
    if (mean === null) return null;
    return roundMeterFactor(
      correctedMeterFactor(point.oldMeterFactor, mean),
      d,
    );
  }
  const prev = point.conferences[index - 1];
  const prevApplied =
    prev.meterFactorApplied ??
    factorBeforeConference(point, index - 1, limits, inverted, d);
  const prevRes = conferenceResult(prev, limits, inverted);
  if (prevApplied === null) return null;
  if (prevRes === null || prevRes.meanFactor === null) return prevApplied;
  if (prevRes.complete && prevRes.passed) return prevApplied;
  return roundMeterFactor(
    correctedMeterFactor(prevApplied, prevRes.meanFactor),
    d,
  );
}

export function leftMeterFactor(
  point: FlowPoint,
  limits: CalibrationLimits,
  inverted: boolean,
  digits: number,
): number {
  const conf = leftConference(point);
  if (!conf) return roundMeterFactor(point.oldMeterFactor, digits);
  const raw =
    conf.meterFactorApplied ??
    factorBeforeConference(
      point,
      point.conferences.indexOf(conf),
      limits,
      inverted,
      digits,
    ) ??
    point.oldMeterFactor;
  return roundMeterFactor(raw, digits);
}

export function suggestedNewFactor(
  point: FlowPoint,
  limits: CalibrationLimits,
  inverted: boolean,
  digits: number,
): number | null {
  const d = clampMeterFactorDigits(digits);
  const last = leftConference(point);
  if (last) {
    const index = point.conferences.indexOf(last);
    const applied =
      last.meterFactorApplied ??
      factorBeforeConference(point, index, limits, inverted, d);
    const confRes = conferenceResult(last, limits, inverted);
    if (confRes && confRes.complete && confRes.passed) return applied;
    if (confRes?.meanFactor != null && applied !== null) {
      return roundMeterFactor(
        correctedMeterFactor(applied, confRes.meanFactor),
        d,
      );
    }
  }
  const mean = verificationResult(point, limits, inverted).meanFactor;
  if (mean === null) return null;
  return roundMeterFactor(correctedMeterFactor(point.oldMeterFactor, mean), d);
}

export type GenericCycle = {
  standard: number | null;
  instrument: number | null;
  temperature: number | null;
};

export function cycleIsFilled(c: GenericCycle): boolean {
  return c.standard !== null && c.instrument !== null;
}

export function cycleError(c: GenericCycle): number | null {
  return cycleIsFilled(c) ? c.instrument! - c.standard! : null;
}

function cyclesFrom(raw: unknown): GenericCycle[] {
  return asList(raw).map((item) => {
    const json = asMap(item);
    return {
      standard: numOrNull(json.standard),
      instrument: numOrNull(json.instrument),
      temperature: numOrNull(json.temperature),
    };
  });
}

export type GenericPoint = {
  id: string;
  label: string;
  oldFactor: number | null;
  newValue: number | null;
  cycles: GenericCycle[];
  conferences: GenericCycle[];
  isConference: boolean;
};

function genericPointFrom(item: unknown): GenericPoint {
  const json = asMap(item);
  return {
    id: jsonText(json.id),
    label: jsonText(json.label),
    oldFactor: numOrNull(json.oldFactor),
    newValue: numOrNull(json.newValue),
    isConference: json.isConference === true,
    cycles: cyclesFrom(json.cycles),
    conferences: cyclesFrom(json.conferences),
  };
}

export function genericHasReadings(p: GenericPoint): boolean {
  return (
    p.cycles.some(cycleIsFilled) ||
    p.conferences.some(cycleIsFilled) ||
    p.oldFactor !== null ||
    p.newValue !== null
  );
}

const defined = (v: number | null): v is number => v !== null;

export const genericStats = {
  errors: (p: GenericPoint) => p.cycles.map(cycleError).filter(defined),
  meanError: (p: GenericPoint) =>
    meanOrNull(p.cycles.map(cycleError).filter(defined)),
  meanStandard: (p: GenericPoint) =>
    meanOrNull(p.cycles.filter(cycleIsFilled).map((c) => c.standard!)),
  meanInstrument: (p: GenericPoint) =>
    meanOrNull(p.cycles.filter(cycleIsFilled).map((c) => c.instrument!)),
  meanTemperature: (p: GenericPoint) =>
    meanOrNull(
      p.cycles
        .filter((c) => cycleIsFilled(c) && c.temperature !== null)
        .map((c) => c.temperature!),
    ),
  meanConferenceError: (p: GenericPoint) =>
    meanOrNull(p.conferences.map(cycleError).filter(defined)),
  meanConferenceStandard: (p: GenericPoint) =>
    meanOrNull(p.conferences.filter(cycleIsFilled).map((c) => c.standard!)),
  meanConferenceInstrument: (p: GenericPoint) =>
    meanOrNull(p.conferences.filter(cycleIsFilled).map((c) => c.instrument!)),
  meanConferenceTemperature: (p: GenericPoint) =>
    meanOrNull(
      p.conferences
        .filter((c) => cycleIsFilled(c) && c.temperature !== null)
        .map((c) => c.temperature!),
    ),
};

export function genericIsApproved(
  p: GenericPoint,
  maxError: number | null,
): boolean {
  const mean = genericStats.meanError(p);
  if (mean === null) return true;
  if (maxError === null || maxError <= 0) return true;
  const confE = genericStats.meanConferenceError(p);
  if (confE !== null) return withinLimit(confE, maxError);
  return withinLimit(mean, maxError);
}

export type TelemetryTake = {
  standard: number | null;
  instrument: number | null;
};

export function takeIsFilled(t: TelemetryTake): boolean {
  return t.standard !== null && t.instrument !== null;
}

export function takeError(t: TelemetryTake): number | null {
  if (!takeIsFilled(t)) return null;
  return Math.abs(t.instrument! - t.standard!);
}

export type TelemetryChannel = {
  id: string;
  key: string;
  label: string;
  unit: string;
  found: TelemetryTake[];
  left: TelemetryTake[];
};

function takesFrom(raw: unknown): TelemetryTake[] {
  return asList(raw).map((item) => {
    const json = asMap(item);
    return {
      standard: numOrNull(json.standard),
      instrument: numOrNull(json.instrument),
    };
  });
}

export const channelIsLevel = (c: TelemetryChannel) => c.key === "level";
export const channelHasFound = (c: TelemetryChannel) =>
  c.found.some(takeIsFilled);
export const channelHasLeft = (c: TelemetryChannel) =>
  c.left.some(takeIsFilled);
export const channelHasReadings = (c: TelemetryChannel) =>
  channelHasFound(c) || channelHasLeft(c);
export const channelTakes = (c: TelemetryChannel, found: boolean) =>
  found ? c.found : c.left;
export const channelMeanError = (c: TelemetryChannel, found: boolean) =>
  meanOrNull(channelTakes(c, found).map(takeError).filter(defined));

export type CalibrationStandard = {
  id: string;
  tag: string;
  description: string;
  certificate: string;
  validity: string;
  uncertainty: string;
  coverageK: string;
  resolution: string;
  stability: string;
  manufacturer: string;
  model: string;
  serialNumber: string;
  executant: string;
  calibrationDate: string;
  nominalValue: string;
  certifiedValue: string;
};

function standardFrom(item: unknown): CalibrationStandard {
  const json = asMap(item);
  return {
    id: jsonText(json.id),
    tag: jsonText(json.tag),
    description: jsonText(json.description),
    certificate: jsonText(json.certificate),
    validity: jsonText(json.validity),
    uncertainty: jsonText(json.uncertainty),
    coverageK: jsonText(json.coverageK),
    resolution: jsonText(json.resolution),
    stability: jsonText(json.stability),
    manufacturer: jsonText(json.manufacturer),
    model: jsonText(json.model),
    serialNumber: jsonText(json.serialNumber ?? json.serial),
    executant: jsonText(json.executant),
    calibrationDate: jsonText(json.calibrationDate),
    nominalValue: jsonText(json.nominalValue),
    certifiedValue: jsonText(json.certifiedValue),
  };
}

const filledText = (s: string) => s.trim().length > 0;

export function standardIsFilled(s: CalibrationStandard): boolean {
  return (
    filledText(s.tag) ||
    filledText(s.description) ||
    filledText(s.certificate) ||
    filledText(s.uncertainty) ||
    filledText(s.manufacturer) ||
    filledText(s.serialNumber) ||
    filledText(s.executant) ||
    filledText(s.nominalValue) ||
    filledText(s.certifiedValue)
  );
}

export function standardUncertaintyLabel(s: CalibrationStandard): string {
  const direct = s.uncertainty.trim();
  if (direct) return direct;
  const match = /±\s*([^·]+)/.exec(s.description);
  return match?.[1]?.trim() ?? "";
}

export function standardUncertaintyPercent(
  s: CalibrationStandard,
): number | null {
  const raw = s.uncertainty.trim()
    ? s.uncertainty.trim()
    : standardUncertaintyLabel(s);
  if (raw.includes("°") || /[a-zA-Z]/.test(raw.replace(/%/g, ""))) return null;
  return parsePercentNumber(raw);
}

export function standardCoverageK(s: CalibrationStandard): number {
  const value = parseBrNumber(s.coverageK);
  if (value === null || value <= 0) return 2;
  return value;
}

export type CoriolisCoefficient = {
  id: string;
  label: string;
  found: string;
  left: string;
};

export function coriolisValue(c: CoriolisCoefficient, found: boolean): string {
  if (found) return c.found.trim();
  const left = c.left.trim();
  return left || c.found.trim();
}

export type CalibrationStatus =
  "draft" | "inProgress" | "pendingReview" | "done";

export type CalibrationJob = {
  id: string;
  kind: CalibrationKind;
  createdAt: Date;
  updatedAt: Date | null;
  number: string;
  clientId: string;
  clientName: string;
  serviceRequester: string;
  orderNumber: string;
  clientCnpj: string;
  clientAddress: string;
  equipmentId: string;
  equipmentTag: string;
  equipmentType: string;
  manufacturer: string;
  model: string;
  serialNumber: string;
  workingPrinciple: string;
  installLocation: string;
  systemType: string;
  systemId: string;
  systemTag: string;
  assemblyKind: string;
  presetTag: string;
  presetManufacturer: string;
  presetModel: string;
  presetSerial: string;
  instrumentRole: string;
  fluid: string;
  fluidDensityMin: string;
  fluidDensityMax: string;
  fluidViscosityMin: string;
  fluidViscosityMax: string;
  fluidDensityRefTemp: string;
  fluidViscosityRefTemp: string;
  fluidReferenceTemp: string;
  productDensity: string;
  productTemperature: string;
  site: string;
  procedure: string;
  ambientTemp: string;
  humidity: string;
  pressure: string;
  technicianName: string;
  notes: string;
  measurementUncertainty: string;
  coverageFactor: string;
  effectiveDof: string;
  meterKFactorFound: string;
  meterKFactorLeft: string;
  instrumentResolution: string;
  tankType: string;
  concentrator: string;
  deviceId: string;
  fieldTechnicianName: string;
  runCount: number;
  flowCount: number;
  cycleCount: number;
  measurementUnit: string;
  volumeUnit: string;
  meterFactorDigits: number;
  limits: CalibrationLimits;
  points: FlowPoint[];
  genericPoints: GenericPoint[];
  telemetryChannels: TelemetryChannel[];
  standards: CalibrationStandard[];
  coriolisCoefficients: CoriolisCoefficient[];
  status: CalibrationStatus;
  calibrationDate: string;
  osId: string;
  osNumber: string;
  calibrationSlotId: string;
};

function defaultProcedure(kind: CalibrationKind): string {
  return kind === "telemetry"
    ? TELEMETRY_PROCEDURE_DEFAULT
    : "Comparação direta";
}

function parseDate(raw: string): Date | null {
  if (!raw) return null;
  // O app grava a hora do aparelho sem fuso; no servidor (UTC) viraria outro dia.
  const naive = /T\d{2}:\d{2}/.test(raw) && !/(Z|[+-]\d{2}:?\d{2})$/i.test(raw);
  const d = new Date(naive ? `${raw}-03:00` : raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

function defaultTelemetryChannels(): TelemetryChannel[] {
  const empty = (): TelemetryTake => ({ standard: null, instrument: null });
  return [
    {
      id: "level",
      key: "level",
      label: "Nível",
      unit: "mm",
      found: [empty(), empty(), empty()],
      left: [empty(), empty(), empty()],
    },
    {
      id: "temperature",
      key: "temperature",
      label: "Temperatura",
      unit: "°C",
      found: [empty()],
      left: [empty()],
    },
  ];
}

export function jobFromJson(json: Record<string, unknown>): CalibrationJob {
  const kind = calibrationKindFrom(json.kind);
  const procedure = jsonText(json.procedure);
  const densityRef = jsonText(json.fluidDensityRefTemp);
  const telemetryRaw = asList(json.telemetryChannels);
  const status = jsonText(json.status);
  return {
    id: jsonText(json.id),
    kind,
    createdAt: parseDate(jsonText(json.createdAt)) ?? new Date(),
    updatedAt: parseDate(jsonText(json.updatedAt)),
    number: jsonText(json.number),
    clientId: jsonText(json.clientId),
    clientName: jsonText(json.clientName),
    serviceRequester: jsonText(
      json.serviceRequester ?? json.solicitante ?? json.solicitanteServico,
    ),
    orderNumber: jsonText(json.orderNumber ?? json.pedido ?? json.numeroPedido),
    clientCnpj: jsonText(json.clientCnpj),
    clientAddress: jsonText(json.clientAddress),
    equipmentId: jsonText(json.equipmentId),
    equipmentTag: jsonText(json.equipmentTag),
    equipmentType: jsonText(json.equipmentType),
    manufacturer: jsonText(json.manufacturer),
    model: jsonText(json.model),
    serialNumber: jsonText(json.serialNumber),
    workingPrinciple: jsonText(json.workingPrinciple),
    installLocation: jsonText(json.installLocation),
    systemType: jsonText(json.systemType),
    systemId: jsonText(json.systemId),
    systemTag: jsonText(json.systemTag),
    assemblyKind: jsonText(json.assemblyKind),
    presetTag: jsonText(json.presetTag),
    presetManufacturer: jsonText(json.presetManufacturer),
    presetModel: jsonText(json.presetModel),
    presetSerial: jsonText(json.presetSerial),
    instrumentRole: jsonText(json.instrumentRole),
    fluid: jsonText(json.fluid),
    fluidDensityMin: jsonText(json.fluidDensityMin),
    fluidDensityMax: jsonText(json.fluidDensityMax),
    fluidViscosityMin: jsonText(json.fluidViscosityMin),
    fluidViscosityMax: jsonText(json.fluidViscosityMax),
    fluidDensityRefTemp: densityRef || jsonText(json.fluidReferenceTemp),
    fluidViscosityRefTemp: jsonText(json.fluidViscosityRefTemp),
    fluidReferenceTemp: jsonText(json.fluidReferenceTemp),
    productDensity: jsonText(json.productDensity),
    productTemperature: jsonText(json.productTemperature),
    site: jsonText(json.site),
    procedure: procedure || defaultProcedure(kind),
    ambientTemp: jsonText(json.ambientTemp),
    humidity: jsonText(json.humidity),
    pressure: jsonText(json.pressure),
    technicianName: jsonText(json.technicianName),
    notes: jsonText(json.notes),
    measurementUncertainty: jsonText(json.measurementUncertainty),
    coverageFactor: jsonText(json.coverageFactor),
    effectiveDof: jsonText(json.effectiveDof),
    meterKFactorFound:
      jsonText(json.meterKFactorFound) || jsonText(json.meterKFactor),
    meterKFactorLeft: jsonText(json.meterKFactorLeft),
    instrumentResolution: jsonText(json.instrumentResolution),
    tankType: jsonText(json.tankType),
    concentrator: jsonText(json.concentrator),
    deviceId: jsonText(json.deviceId),
    fieldTechnicianName: jsonText(json.fieldTechnicianName),
    runCount: clamp(int(json.runCount, 2), 2, 5),
    flowCount: clamp(int(json.flowCount, 2), 1, 8),
    cycleCount: clamp(int(json.cycleCount, 3), 1, 10),
    measurementUnit:
      jsonText(json.measurementUnit) || defaultMeasurementUnit(kind),
    volumeUnit: jsonText(json.volumeUnit) || "L",
    meterFactorDigits: clampMeterFactorDigits(
      int(json.meterFactorDigits, DEFAULT_METER_FACTOR_DIGITS),
    ),
    limits: limitsFrom(json.limits),
    points: asList(json.points).map(flowPointFrom),
    genericPoints: asList(json.genericPoints).map(genericPointFrom),
    telemetryChannels:
      telemetryRaw.length > 0
        ? telemetryRaw.map((item) => {
            const cj = asMap(item);
            return {
              id: jsonText(cj.id),
              key: jsonText(cj.key),
              label: jsonText(cj.label),
              unit: jsonText(cj.unit),
              found: takesFrom(cj.found),
              left: takesFrom(cj.left),
            };
          })
        : kind === "telemetry"
          ? defaultTelemetryChannels()
          : [],
    standards: asList(json.standards).map(standardFrom),
    coriolisCoefficients: asList(json.coriolisCoefficients).map((item) => {
      const cj = asMap(item);
      return {
        id: jsonText(cj.id),
        label: jsonText(cj.label),
        found: jsonText(cj.found ?? cj.encontrado),
        left: jsonText(cj.left ?? cj.deixado),
      };
    }),
    status:
      status === "done"
        ? "done"
        : status === "pendingReview"
          ? "pendingReview"
          : status === "inProgress"
            ? "inProgress"
            : "draft",
    calibrationDate: jsonText(json.calibrationDate),
    osId: jsonText(json.osId),
    osNumber: jsonText(json.osNumber),
    calibrationSlotId: jsonText(json.calibrationSlotId),
  };
}

export const isVolumetric = (j: CalibrationJob) =>
  j.kind === "volumetric" || j.kind === "volumetricInverted";
export const isInverted = (j: CalibrationJob) =>
  j.kind === "volumetricInverted";
export const isTelemetry = (j: CalibrationJob) => j.kind === "telemetry";
export const isConductivity = (j: CalibrationJob) => j.kind === "conductivity";
export const isTempKind = (j: CalibrationJob) =>
  j.kind === "temperature" || j.kind === "temperatureMesh";
export const isCoriolis = (j: CalibrationJob) =>
  `${j.workingPrinciple.toLowerCase()} ${j.equipmentType.toLowerCase()}`.includes(
    "coriolis",
  );

export function isPresetAssembly(j: CalibrationJob): boolean {
  const raw = j.assemblyKind.trim().toLowerCase();
  if (raw.includes("preset")) return true;
  if (raw.includes("transm")) return false;
  return j.presetTag.trim().length > 0;
}

export const filledPoints = (j: CalibrationJob) =>
  j.points.filter(pointHasReadings);
export const filledGenericPoints = (j: CalibrationJob) =>
  j.genericPoints.filter(genericHasReadings);
export const filledTelemetryChannels = (j: CalibrationJob) =>
  j.telemetryChannels.filter(channelHasReadings);

/** Mesmo critério do PDF: só emite se há medições preenchidas. */
export function certificateHasMeasurementResults(j: CalibrationJob): boolean {
  return (
    filledPoints(j).length > 0 ||
    filledGenericPoints(j).length > 0 ||
    filledTelemetryChannels(j).length > 0
  );
}

export function hasTemperatureConferenceCycles(j: CalibrationJob): boolean {
  return filledGenericPoints(j).some(
    (p) => p.isConference && p.cycles.some(cycleIsFilled),
  );
}

export function temperatureResultCycles(j: CalibrationJob): GenericPoint[] {
  const filled = filledGenericPoints(j);
  if (!hasTemperatureConferenceCycles(j)) return filled;
  return filled.filter((p) => p.isConference && p.cycles.some(cycleIsFilled));
}

export function jobMeterFactors(j: CalibrationJob, found: boolean): number[] {
  const digits = clampMeterFactorDigits(j.meterFactorDigits);
  return filledPoints(j).map((point) =>
    found
      ? roundMeterFactor(point.oldMeterFactor, digits)
      : leftMeterFactor(point, j.limits, isInverted(j), digits),
  );
}

export function jobLinearity(j: CalibrationJob): number | null {
  return linearityPercent(jobMeterFactors(j, false));
}

export function linearityApplicable(j: CalibrationJob): boolean {
  return jobMeterFactors(j, false).length >= 2;
}

export function linearityOk(j: CalibrationJob): boolean {
  return (
    !linearityApplicable(j) ||
    withinLimit(jobLinearity(j), j.limits.maxLinearityPct)
  );
}

export function jobPassed(j: CalibrationJob): boolean | null {
  if (isVolumetric(j)) {
    const pts = filledPoints(j);
    if (pts.length === 0) return null;
    return (
      pts.every((p) => pointIsApproved(p, j.limits, isInverted(j))) &&
      linearityOk(j)
    );
  }
  if (isTelemetry(j)) {
    return filledTelemetryChannels(j).length === 0 ? null : true;
  }
  if (filledGenericPoints(j).length === 0) return null;
  const maxE = j.limits.maxGenericError;
  if (maxE !== null && maxE > 0) {
    const points = isTempKind(j)
      ? temperatureResultCycles(j)
      : filledGenericPoints(j);
    if (points.length === 0) return null;
    return points.every((p) => genericIsApproved(p, maxE));
  }
  return true;
}

/** O que está fora da tolerância, com o mesmo texto da observação do PDF. */
export function failedCriteria(j: CalibrationJob): string[] {
  if (jobPassed(j) !== false || !isVolumetric(j)) return [];
  const failed = filledPoints(j)
    .filter((point) => !pointIsApproved(point, j.limits, isInverted(j)))
    .map((point) =>
      point.flowRate === null
        ? "vazão"
        : `${formatBrNumber(point.flowRate, 0)} ${point.flowUnit}`,
    );
  if (!linearityOk(j)) failed.push("linearidade");
  return failed;
}

function withPercent(raw: string): string {
  const text = raw.trim();
  if (!text) return "";
  if (text.includes("%") || text.includes("°") || /[a-zA-Z]/.test(text)) {
    return text;
  }
  return `${text}%`;
}

export const measurementULabel = (j: CalibrationJob) =>
  withPercent(j.measurementUncertainty);

export function coverageKLabel(j: CalibrationJob): string {
  const text = j.coverageFactor.trim();
  if (text) return text;
  return measurementULabel(j) ? "2,00" : "";
}

export function veffLabel(j: CalibrationJob): string {
  const text = j.effectiveDof.trim();
  if (text) return text;
  return measurementULabel(j) ? "∞" : "";
}

export function uncertaintyBudgetFor(
  j: CalibrationJob,
  point: FlowPoint,
  found: boolean,
): UncertaintyBudget | null {
  if (!isVolumetric(j)) return null;
  const runs = found
    ? point.verification.filter(runIsFilled)
    : (leftConference(point)?.runs ?? []).filter(runIsFilled);
  const relativeErrors = runs
    .map(runRelativeVolumeError)
    .filter((v): v is number => v !== null);
  const objectVolumes = runs
    .map((r) => r.objectVolume)
    .filter((v): v is number => v !== null);
  const standard = j.standards.find(
    (s) => standardUncertaintyPercent(s) !== null,
  );
  return volumetricUncertainty({
    relativeVolumeErrors: relativeErrors,
    objectVolumes,
    standardExpandedPercent: standard
      ? standardUncertaintyPercent(standard)
      : null,
    standardK: standard ? standardCoverageK(standard) : 2,
    standardResolutionLiters: parseBrNumber(standard?.resolution ?? ""),
    instrumentResolutionLiters: parseBrNumber(j.instrumentResolution),
    standardStabilityPercent: standard
      ? parsePercentNumber(standard.stability)
      : null,
  });
}

export function resultULabel(
  j: CalibrationJob,
  point: FlowPoint,
  found: boolean,
): string {
  if (measurementULabel(j)) return measurementULabel(j);
  const b = uncertaintyBudgetFor(j, point, found);
  return b ? budgetULabel(b) : "";
}

export function resultKLabel(
  j: CalibrationJob,
  point: FlowPoint,
  found: boolean,
): string {
  if (j.coverageFactor.trim()) return j.coverageFactor.trim();
  if (measurementULabel(j)) return coverageKLabel(j);
  const b = uncertaintyBudgetFor(j, point, found);
  return b ? budgetKLabel(b) : "";
}

export function resultVeffLabel(
  j: CalibrationJob,
  point: FlowPoint,
  found: boolean,
): string {
  if (j.effectiveDof.trim()) return j.effectiveDof.trim();
  if (measurementULabel(j)) return veffLabel(j);
  const b = uncertaintyBudgetFor(j, point, found);
  return b ? budgetVeffLabel(b) : "";
}
