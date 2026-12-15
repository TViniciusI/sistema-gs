import Link from "next/link";
import { notFound } from "next/navigation";
import { OpenSlotCalibButton } from "@/components/certificados/open-slot-calib-button";
import { CertificadoViewer } from "@/components/certificados/certificado-viewer";
import { PrintToolbar } from "@/components/os/print-toolbar";
import {
  certificatesForOs,
  fetchCampoCalibrationFull,
  getCampoClient,
  getCampoOrder,
  listCampoCalibrations,
  listCampoClients,
  listCampoFluids,
  listCampoUsers,
} from "@/lib/campo-data";
import {
  clientFromRaw,
  enrichFluidFromCatalog,
  findClient,
  prepareCertificateJob,
  type CertClient,
  type CertFluid,
} from "@/lib/certificado/context";
import { DEFAULT_TECHNICIAN_CARGO } from "@/lib/certificado/format";
import {
  certificateHasMeasurementResults,
  jobFromJson,
} from "@/lib/certificado/job";

export const dynamic = "force-dynamic";

const TZ = "America/Sao_Paulo";

function dateBr(value: Date): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(value);
}

function text(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function fluidFromRaw(raw: Record<string, unknown>): CertFluid {
  return {
    name: text(raw.name),
    densityMin: text(raw.densityMin) || text(raw.density),
    densityMax: text(raw.densityMax),
    viscosityMin: text(raw.viscosityMin) || text(raw.viscosity),
    viscosityMax: text(raw.viscosityMax),
    densityRefTemp:
      text(raw.densityRefTemp) || text(raw.temperature) || "20 °C",
    viscosityRefTemp: text(raw.viscosityRefTemp) || "40 °C",
  };
}

export default async function OsCertificadoEmitirPage({
  params,
}: {
  params: Promise<{ id: string; slotId: string }>;
}) {
  const { id, slotId } = await params;
  const [os, calibrations] = await Promise.all([
    getCampoOrder(id),
    listCampoCalibrations(),
  ]);
  if (!os) notFound();

  const rows = certificatesForOs(os, calibrations);
  const row =
    rows.find((r) => r.slot.id === slotId) ||
    rows.find((r) => r.job?.id === slotId) ||
    rows.find((r) => r.slot.certificateNumber === slotId);
  if (!row) notFound();

  const slot = row.slot;
  const jobId = row.job?.id || slot.jobId;
  const number = slot.certificateNumber || row.job?.number || "";
  const backHref = `/os/${os.id}/certificados/${encodeURIComponent(slot.id)}`;

  // Nunca monta PDF com stub leve da lista (sem pontos) — só getcalib completo.
  const calibration = jobId ? await fetchCampoCalibrationFull(jobId) : null;
  const rawJob = calibration ? jobFromJson(calibration.raw) : null;
  const hasReadings = rawJob
    ? certificateHasMeasurementResults(rawJob)
    : false;

  if (!row.hasCalibration || !calibration || !rawJob || !hasReadings) {
    const lightOrMissing = Boolean(jobId) && !calibration;
    return (
      <div className="space-y-6">
        <PrintToolbar title={`Certificado ${number} · OS GS ${os.number}`} />
        <section className="no-print rounded-3xl border border-dashed border-navy/15 bg-white px-6 py-14 text-center">
          <p className="font-serif text-xl text-navy">
            {lightOrMissing
              ? "Não deu para ler a calibração completa"
              : "Ainda falta a calibração deste certificado"}
          </p>
          <p className="mx-auto mt-2 max-w-lg text-sm text-navy/60">
            {lightOrMissing
              ? "O número já está na OS, mas o arquivo completo (com pontos e resultados) não veio do Drive. Abra a calibração e tente emitir de novo — sem isso o PDF sai só com dados do sistema/medidor."
              : "O número " +
                (number || "deste slot") +
                " já está na OS, mas sem pontos / resultados a emissão não monta o PDF. Preencha no escritório — sem precisar do app."}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {jobId ? (
              <Link
                href={`/calibracao/${encodeURIComponent(jobId)}`}
                className="rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-brass hover:bg-navy-2"
              >
                Abrir calibração
              </Link>
            ) : (
              <OpenSlotCalibButton
                osId={os.id}
                slotId={slot.id}
                label="Criar e preencher calibração"
              />
            )}
            <Link
              href={backHref}
              className="rounded-xl border border-navy/15 bg-white px-4 py-2.5 text-sm font-medium text-navy hover:bg-paper"
            >
              ← Voltar ao certificado
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const [clientList, fluids, users] = await Promise.all([
    listCampoClients(),
    listCampoFluids(),
    listCampoUsers(),
  ]);
  const listed = clientList.map((c) => clientFromRaw(c.raw));
  const hit = findClient(listed, rawJob);
  let client: CertClient | null = hit;
  if (hit?.id) {
    const full = await getCampoClient(hit.id);
    if (full) client = clientFromRaw(full.raw);
  }

  const rawSlots = Array.isArray(os.raw.calibrationSlots)
    ? os.raw.calibrationSlots
    : [];
  const slotRaw = rawSlots.find(
    (item): item is Record<string, unknown> =>
      !!item &&
      typeof item === "object" &&
      (text((item as Record<string, unknown>).id) === slot.id ||
        text((item as Record<string, unknown>).id) ===
          rawJob.calibrationSlotId),
  );
  const slotMap: Record<string, string> | null = slotRaw
    ? Object.fromEntries(
        Object.entries(slotRaw).map(([key, value]) => [key, text(value)]),
      )
    : {
        id: slot.id,
        certificateNumber: slot.certificateNumber,
        equipmentTag: slot.equipmentTag,
        serialNumber: slot.serialNumber,
        installLocation: slot.installLocation,
        kind: slot.kind,
        jobId: slot.jobId,
        labelDate: slot.labelDate,
      };
  if (slotMap && !slotMap.labelDate?.trim() && slot.labelDate.trim()) {
    slotMap.labelDate = slot.labelDate.trim();
  }

  const job = enrichFluidFromCatalog(
    prepareCertificateJob(rawJob, slotMap, client),
    fluids.map((f) => fluidFromRaw(f.raw)),
  );

  const meta = {
    number: job.number.trim() || job.id,
    // prepareCertificateJob já prioriza slot.labelDate (data do adesivo).
    date: job.calibrationDate.trim() || dateBr(job.createdAt),
    issued: dateBr(job.updatedAt ?? job.createdAt),
  };

  const cargos = users
    .filter((u) => u.name.trim())
    .map((u) => ({
      name: u.name,
      cargo: u.cargo.trim() || DEFAULT_TECHNICIAN_CARGO,
    }));

  return (
    <CertificadoViewer
      job={job}
      client={client}
      meta={meta}
      cargos={cargos}
      backHref={backHref}
    />
  );
}
