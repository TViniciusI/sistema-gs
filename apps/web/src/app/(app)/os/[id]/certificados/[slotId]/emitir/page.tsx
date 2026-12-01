import Link from "next/link";
import { notFound } from "next/navigation";
import { CertificadoViewer } from "@/components/certificados/certificado-viewer";
import { PrintToolbar } from "@/components/os/print-toolbar";
import {
  buildCalibrationWorkbench,
  certificatesForOs,
  getCampoCalibration,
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
import { jobFromJson } from "@/lib/certificado/job";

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
  const fullJob = jobId ? await getCampoCalibration(jobId) : null;
  const calibration = fullJob || row.job;
  const number = slot.certificateNumber || calibration?.number || "";
  const backHref = `/os/${os.id}/certificados/${encodeURIComponent(slot.id)}`;
  const workbench = buildCalibrationWorkbench(calibration?.raw);

  if (!row.hasCalibration || !calibration || !workbench.hasAny) {
    return (
      <div className="space-y-6">
        <PrintToolbar title={`Certificado ${number} · OS GS ${os.number}`} />
        <section className="no-print rounded-3xl border border-dashed border-navy/15 bg-white px-6 py-14 text-center">
          <p className="font-serif text-xl text-navy">
            Certificado sem calibração preenchida
          </p>
          <p className="mt-2 text-sm text-navy/60">
            Preencha e finalize a calibração no GS Campo para liberar a emissão.
          </p>
          <Link
            href={backHref}
            className="mt-6 inline-flex text-sm font-semibold text-navy hover:text-navy-2"
          >
            ← Voltar ao certificado
          </Link>
        </section>
      </div>
    );
  }

  const rawJob = jobFromJson(calibration.raw);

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
    : null;

  const job = enrichFluidFromCatalog(
    prepareCertificateJob(rawJob, slotMap, client),
    fluids.map((f) => fluidFromRaw(f.raw)),
  );

  const meta = {
    number: job.number.trim() || job.id,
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
