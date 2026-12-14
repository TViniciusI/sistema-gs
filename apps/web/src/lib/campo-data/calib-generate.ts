/**
 * Gera planilha volumétrica: padrões no intervalo, objetos para o Mf-alvo
 * (fator novo / antigo na verificação; ~1,0 na conferência), com
 * repetibilidade controlada.
 */

import {
  correctedMeterFactor,
  meterFactor,
  meanOf,
  repeatabilityPercent,
  volumetricErrorPercent,
} from "./calibration-math";

export type GenerateVolumetricInput = {
  flowCount: number;
  verificationRuns: number;
  conferenceRuns: number;
  standardMin: number;
  standardMax: number;
  /** Fator K encontrado (antigo). */
  oldFactor: number;
  /** Fator K deixado (novo). */
  leftFactor: number;
  /** Limite de erro volumétrico % (conferência). */
  maxErrorPct: number;
  /** Limite de repetibilidade % (Máx−Mín)/Mín. */
  maxRepeatabilityPct: number;
  inverted?: boolean;
  flowUnit?: string;
};

export type GeneratedRun = {
  standardVolume: number;
  objectVolume: number;
};

export type GeneratedPoint = {
  flowRate: number | null;
  flowUnit: string;
  oldMeterFactor: number;
  verification: GeneratedRun[];
  conferences: Array<{
    meterFactorApplied: number;
    runs: GeneratedRun[];
  }>;
};

export type GenerateVolumetricResult = {
  ok: true;
  points: GeneratedPoint[];
  oldFactor: number;
  leftFactor: number;
  targetVerificationMf: number;
  verificationMeanMf: number | null;
  suggestedLeft: number | null;
  verificationRepeatabilityPct: number | null;
} | {
  ok: false;
  error: string;
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function roundMf(n: number, digits = 6): number {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

/**
 * Distribui `count` volumes únicos (centavos) no intervalo [min, max],
 * bem espalhados — evita repetir o mesmo valor.
 */
export function generateUniqueStandards(
  count: number,
  min: number,
  max: number,
): number[] | { error: string } {
  if (!(count > 0)) return { error: "Informe a quantidade de corridas." };
  if (!(min < max)) {
    return { error: "O máximo do padrão deve ser maior que o mínimo." };
  }
  const minC = Math.round(min * 100);
  const maxC = Math.round(max * 100);
  const slots = maxC - minC + 1;
  if (slots < count) {
    return {
      error: `Intervalo pequeno demais para ${count} valores únicos (há só ${slots} centésimos).`,
    };
  }

  const cents: number[] = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    // Offset leve evita amontoar nos extremos quando o grid é denso.
    const wobble = count > 2 ? ((i % 3) - 1) * 0.07 : 0;
    const raw = minC + (t + wobble / Math.max(count - 1, 1)) * (maxC - minC);
    let c = Math.round(Math.min(maxC, Math.max(minC, raw)));
    // Garante unicidade avançando/recuando no grid.
    let step = 1;
    while (cents.includes(c)) {
      const next = c + (i % 2 === 0 ? step : -step);
      if (next >= minC && next <= maxC && !cents.includes(next)) {
        c = next;
        break;
      }
      step += 1;
      if (step > slots) {
        return { error: "Não foi possível gerar padrões sem repetir." };
      }
    }
    cents.push(c);
  }
  // Embaralha levemente a ordem por ponto (mantém espalhamento).
  for (let i = cents.length - 1; i > 0; i--) {
    const j = (i * 17 + 3) % (i + 1);
    const tmp = cents[i]!;
    cents[i] = cents[j]!;
    cents[j] = tmp;
  }
  return cents.map((c) => c / 100);
}

/**
 * Fatores em torno do alvo com (Máx−Mín)/Mín ≤ limite de repetibilidade.
 * Se o alvo implica erro > limite (verificação típica), o erro médio é
 * aceito; a variação entre corridas respeita a repetibilidade.
 */
export function generateFactorsAroundTarget(
  count: number,
  target: number,
  maxRepeatabilityPct: number,
): number[] | { error: string } {
  if (!(count > 0)) return { error: "Quantidade de corridas inválida." };
  if (!(target > 0)) return { error: "Fator alvo deve ser positivo." };
  if (!(maxRepeatabilityPct > 0)) {
    return { error: "Informe a repetibilidade máxima (%)." };
  }

  if (count === 1) return [roundMf(target)];

  // Usa ~80% do orçamento de repetibilidade.
  const budget = Math.max(0.0001, maxRepeatabilityPct * 0.8);
  // (max-min)/min = budget/100 → amplitude relativa ≈ budget/200 em cada lado
  // quando centrado: max = min * (1 + r), com r = budget/100.
  const r = budget / 100;
  const minF = target / (1 + r / 2);
  const maxF = minF * (1 + r);

  const factors: number[] = [];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    // Alterna para não ficar monotônico óbvio demais.
    const zig = i % 2 === 0 ? t : 1 - t;
    const mixed = (t + zig) / 2;
    factors.push(roundMf(minF + mixed * (maxF - minF)));
  }

  // Ajusta a média para o alvo (escala uniforme).
  const mean = meanOf(factors);
  if (mean == null || mean === 0) return { error: "Falha ao gerar fatores." };
  const scaled = factors.map((f) => roundMf((f * target) / mean));
  const rep = repeatabilityPercent(scaled);
  if (rep != null && rep > maxRepeatabilityPct + 1e-6) {
    // Encolhe em direção ao alvo.
    const shrink = maxRepeatabilityPct / (rep || 1);
    const tightened = scaled.map((f) =>
      roundMf(target + (f - target) * shrink * 0.95),
    );
    const mean2 = meanOf(tightened);
    if (mean2 == null || mean2 === 0) {
      return { error: "Falha ao ajustar repetibilidade." };
    }
    return tightened.map((f) => roundMf((f * target) / mean2));
  }
  return scaled;
}

function objectFromStandard(
  standard: number,
  mf: number,
  inverted: boolean,
): number {
  if (inverted) return round2(standard * mf);
  if (mf === 0) return 0;
  return round2(standard / mf);
}

function runsFrom(
  standards: number[],
  factors: number[],
  inverted: boolean,
): GeneratedRun[] {
  return standards.map((standardVolume, i) => {
    const mf = factors[i] ?? factors[0]!;
    return {
      standardVolume,
      objectVolume: objectFromStandard(standardVolume, mf, inverted),
    };
  });
}

/** Monta os pontos da calibração volumétrica gerada. */
export function generateVolumetricSheet(
  input: GenerateVolumetricInput,
): GenerateVolumetricResult {
  const flowCount = Math.floor(input.flowCount);
  const verificationRuns = Math.floor(input.verificationRuns);
  const conferenceRuns = Math.floor(input.conferenceRuns);
  const inverted = Boolean(input.inverted);
  const flowUnit = (input.flowUnit || "L/min").trim() || "L/min";

  if (flowCount < 1 || flowCount > 12) {
    return { ok: false, error: "Quantidade de vazões: use de 1 a 12." };
  }
  if (verificationRuns < 2 || verificationRuns > 10) {
    return {
      ok: false,
      error: "Corridas de verificação: use de 2 a 10.",
    };
  }
  if (conferenceRuns < 0 || conferenceRuns > 10) {
    return {
      ok: false,
      error: "Corridas de conferência: use de 0 a 10.",
    };
  }
  if (!(input.oldFactor > 0) || !(input.leftFactor > 0)) {
    return {
      ok: false,
      error: "Informe fator antigo (encontrado) e fator novo (deixado) > 0.",
    };
  }
  if (!(input.maxRepeatabilityPct > 0)) {
    return { ok: false, error: "Informe a repetibilidade máxima (%)." };
  }
  if (!(input.maxErrorPct > 0)) {
    return { ok: false, error: "Informe o erro máximo (%)." };
  }

  // Novo = antigo × Mf_médio → Mf_médio alvo da verificação.
  const targetVerificationMf = input.leftFactor / input.oldFactor;
  if (!(targetVerificationMf > 0)) {
    return { ok: false, error: "Fatores inválidos para calcular o Mf alvo." };
  }

  const totalRuns =
    flowCount * (verificationRuns + (conferenceRuns > 0 ? conferenceRuns : 0));
  const pool = generateUniqueStandards(
    totalRuns,
    input.standardMin,
    input.standardMax,
  );
  if ("error" in pool) return { ok: false, error: pool.error };

  let cursor = 0;
  const points: GeneratedPoint[] = [];
  const allVerificationMfs: number[] = [];

  for (let p = 0; p < flowCount; p++) {
    const vStandards = pool.slice(cursor, cursor + verificationRuns);
    cursor += verificationRuns;

    const vFactors = generateFactorsAroundTarget(
      verificationRuns,
      targetVerificationMf,
      input.maxRepeatabilityPct,
    );
    if ("error" in vFactors) return { ok: false, error: vFactors.error };

    const verification = runsFrom(vStandards, vFactors, inverted);
    for (const run of verification) {
      const mf = meterFactor(
        run.standardVolume,
        run.objectVolume,
        inverted,
      );
      if (mf != null) allVerificationMfs.push(mf);
    }

    const conferences: GeneratedPoint["conferences"] = [];
    if (conferenceRuns > 0) {
      const cStandards = pool.slice(cursor, cursor + conferenceRuns);
      cursor += conferenceRuns;
      // Após deixar o fator novo, a conferência deve ficar perto de Mf = 1.
      const cFactors = generateFactorsAroundTarget(
        conferenceRuns,
        1,
        Math.min(input.maxRepeatabilityPct, input.maxErrorPct * 2),
      );
      if ("error" in cFactors) return { ok: false, error: cFactors.error };

      // Garante que cada erro de conferência caiba no limite (ajuste fino).
      const clamped = cFactors.map((mf) => {
        const err = Math.abs((1 - mf) * 100);
        if (err <= input.maxErrorPct) return mf;
        const maxDev = input.maxErrorPct / 100;
        // Erro = (1-mf)*100 → mf em [1 - maxDev, 1 + maxDev] aproximadamente
        // (sinal: erro positivo quando mf < 1).
        const lo = 1 - maxDev;
        const hi = 1 + maxDev;
        return roundMf(Math.min(hi, Math.max(lo, mf)));
      });
      const meanC = meanOf(clamped);
      const finalC =
        meanC && meanC !== 0
          ? clamped.map((f) => roundMf(f / meanC)) // recentra em 1
          : clamped;

      conferences.push({
        meterFactorApplied: input.leftFactor,
        runs: runsFrom(cStandards, finalC, inverted),
      });
    }

    points.push({
      flowRate: null,
      flowUnit,
      oldMeterFactor: input.oldFactor,
      verification,
      conferences,
    });
  }

  const verificationMeanMf = meanOf(allVerificationMfs);
  const suggestedLeft =
    verificationMeanMf != null
      ? correctedMeterFactor(input.oldFactor, verificationMeanMf)
      : null;

  return {
    ok: true,
    points,
    oldFactor: input.oldFactor,
    leftFactor: input.leftFactor,
    targetVerificationMf,
    verificationMeanMf,
    suggestedLeft,
    verificationRepeatabilityPct: repeatabilityPercent(allVerificationMfs),
  };
}

/** Ajuda a validar uma corrida gerada (testes / UI). */
export function runStats(
  runs: GeneratedRun[],
  inverted = false,
): {
  factors: number[];
  meanMf: number | null;
  repeatabilityPct: number | null;
  errorsPct: Array<number | null>;
} {
  const factors: number[] = [];
  const errorsPct: Array<number | null> = [];
  for (const run of runs) {
    const mf = meterFactor(run.standardVolume, run.objectVolume, inverted);
    if (mf != null) factors.push(mf);
    errorsPct.push(
      volumetricErrorPercent(run.standardVolume, run.objectVolume, inverted),
    );
  }
  return {
    factors,
    meanMf: meanOf(factors),
    repeatabilityPct: repeatabilityPercent(factors),
    errorsPct,
  };
}
