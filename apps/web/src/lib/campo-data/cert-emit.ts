import {
  certificateHasMeasurementResults,
  jobFromJson,
  type CalibrationJob,
} from "@/lib/certificado/job";
import {
  fetchCampoCalibrationFull,
  type CampoCalibration,
} from "./catalog";
import { fetchCampoClientFresh } from "./clients";
import type { CampoClient } from "./types";

async function sleep(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

/** getcalib com 1 retry — Drive às vezes falha na 1ª leitura. */
export async function loadCalibrationForEmit(
  jobId: string,
): Promise<CampoCalibration | null> {
  const key = String(jobId || "").trim();
  if (!key) return null;
  let last: CampoCalibration | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    last = await fetchCampoCalibrationFull(key);
    if (last && !last.payloadLight) {
      const job = jobFromJson(last.raw);
      if (certificateHasMeasurementResults(job)) return last;
      // Payload “completo” sem pontos: não adianta retry.
      return last;
    }
    if (attempt === 0) await sleep(800);
  }
  return last;
}

export function emitJobFromCalibration(
  calibration: CampoCalibration | null,
): {
  job: CalibrationJob | null;
  hasReadings: boolean;
  payloadLight: boolean;
} {
  if (!calibration || calibration.payloadLight) {
    return { job: null, hasReadings: false, payloadLight: true };
  }
  const job = jobFromJson(calibration.raw);
  return {
    job,
    hasReadings: certificateHasMeasurementResults(job),
    payloadLight: false,
  };
}

/**
 * Cadastro completo do cliente (sistemas / PT100 / densímetro).
 * Sem isso o PDF de emitir sai só com o medidor do job.
 */
export async function loadClientForEmit(
  clientId: string,
): Promise<CampoClient | null> {
  const key = String(clientId || "").trim();
  if (!key) return null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const full = await fetchCampoClientFresh(key);
    if (full && !full.payloadLight) return full;
    if (attempt === 0) await sleep(800);
  }
  return null;
}
