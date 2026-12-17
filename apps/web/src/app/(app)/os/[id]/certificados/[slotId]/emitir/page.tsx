import Link from "next/link";
import { notFound } from "next/navigation";
import { OpenSlotCalibButton } from "@/components/certificados/open-slot-calib-button";
import { CertificadoViewer } from "@/components/certificados/certificado-viewer";
import { PrintToolbar } from "@/components/os/print-toolbar";
import {
  certificatesForOs,
  emitJobFromCalibration,
  getCampoOrder,
  getCampoPublicCertificate,
  listCampoCalibrations,
  listCampoClients,
  listCampoFluids,
  listCampoUsers,
  loadCalibrationForEmit,
  loadClientForEmit,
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
  certificateSignatory,
  osFuncoesFromRaw,
} from "@/lib/certificado/signatory";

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

function Field({ label, value }: { label: string; value?: string }) {
  const v = (value || "").trim();
  if (!v) return null;
  return (
    <div className="rounded-2xl bg-paper px-4 py-3 text-left">
      <p className="text-[10px] uppercase tracking-wide text-navy/45">{label}</p>
      <p className="mt-1 text-sm font-medium text-navy">{v}</p>
    </div>
  );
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

  const [calibration, publicCert] = await Promise.all([
    jobId ? loadCalibrationForEmit(jobId) : Promise.resolve(null),
    getCampoPublicCertificate({
      number: slot.certificateNumber || row.job?.number,
      jobId: jobId || undefined,
      osId: os.id,
    }),
  ]);
  const { job: rawJob, hasReadings, payloadLight } =
    emitJobFromCalibration(calibration);

  if (!row.hasCalibration || !calibration || !rawJob || !hasReadings) {
    const lightOrMissing = Boolean(jobId) && (!calibration || payloadLight);
    return (
      <div className="space-y-6">
        <PrintToolbar title={`Certificado ${number} · OS GS ${os.number}`} />
        <section className="no-print rounded-3xl border border-dashed border-brass/40 bg-white px-6 py-10 text-center md:px-8">
          <p className="font-serif text-xl text-navy">
            {lightOrMissing
              ? "Cadastro ok — falta carregar os resultados para emitir"
              : "Ainda faltam os pontos desta calibração"}
          </p>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-navy/60">
            {lightOrMissing
              ? "Na ficha do certificado você já vê cliente, sistema e instrumento (cadastro). O PDF de emitir precisa também dos pontos/resultados no arquivo completo do Drive — sem isso o certificado saía só com cabeçalho e confundia."
              : `O número ${number || "deste slot"} está na OS, mas ainda não há medições preenchidas para montar a tabela de resultados.`}
          </p>

          {(publicCert || slot.equipmentTag || slot.serialNumber) && (
            <div className="mx-auto mt-6 grid max-w-2xl gap-3 text-left sm:grid-cols-2">
              <Field
                label="Cliente"
                value={publicCert?.clientName || os.clientName}
              />
              <Field
                label="Local"
                value={
                  publicCert?.installLocation ||
                  slot.installLocation ||
                  publicCert?.site
                }
              />
              <Field
                label="TAG"
                value={publicCert?.equipmentTag || slot.equipmentTag}
              />
              <Field
                label="N/S"
                value={publicCert?.serialNumber || slot.serialNumber}
              />
              <Field
                label="Sistema"
                value={[publicCert?.systemType, publicCert?.systemTag]
                  .filter(Boolean)
                  .join(" · ")}
              />
              <Field label="Fluido" value={publicCert?.fluid} />
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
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
            <Link
              href={`/os/${os.id}/certificados/${encodeURIComponent(slot.id)}/emitir`}
              className="rounded-xl border border-brass bg-white px-4 py-2.5 text-sm font-semibold text-navy hover:bg-paper"
            >
              Tentar emitir de novo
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
  // Sempre cadastro completo: lista leve não traz densímetro/PT100 da plataforma.
  let client: CertClient | null = null;
  if (hit?.id) {
    const full = await loadClientForEmit(hit.id);
    if (full && !full.payloadLight) client = clientFromRaw(full.raw);
  } else if (hit && hit.systems.length > 0) {
    client = hit;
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

  const prepared = enrichFluidFromCatalog(
    prepareCertificateJob(rawJob, slotMap, client),
    fluids.map((f) => fluidFromRaw(f.raw)),
  );
  const signatory = certificateSignatory({
    stored: prepared.technicianName,
    fieldTechnicianName: prepared.fieldTechnicianName,
    osTechnicianName: os.technicianName,
    funcoes: osFuncoesFromRaw(os.raw),
  });
  const job = signatory
    ? { ...prepared, technicianName: signatory, fieldTechnicianName: signatory }
    : prepared;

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
