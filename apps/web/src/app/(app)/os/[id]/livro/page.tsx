import Link from "next/link";
import { notFound } from "next/navigation";
import {
  LivroBookViewer,
  type LivroBookCert,
} from "@/components/os/livro-book-viewer";
import { OsDrivePanel } from "@/components/os/os-drive-panel";
import {
  buildCalibrationWorkbench,
  campoAppUrl,
  certificatesForOs,
  getCampoCalibration,
  getCampoClient,
  getCampoOrder,
  groupCertificatesByKind,
  kindLabel,
  listCampoCalibrations,
  listCampoClients,
  listCampoFluids,
  listCampoOsDriveFiles,
  listCampoUsers,
  publicCertUrl,
  resolveCampoOsNumber,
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
import { jobFromJson, type CalibrationJob } from "@/lib/certificado/job";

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

async function mapPool<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from(
    { length: Math.min(concurrency, Math.max(items.length, 1)) },
    async () => {
      while (next < items.length) {
        const index = next++;
        results[index] = await fn(items[index], index);
      }
    },
  );
  await Promise.all(workers);
  return results;
}

export default async function OsLivroPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const osNumber = await resolveCampoOsNumber(id);
  const [os, calibrations, drivePrefetch, clientList, fluids, users] =
    await Promise.all([
      getCampoOrder(id),
      listCampoCalibrations(),
      osNumber ? listCampoOsDriveFiles(osNumber) : Promise.resolve(null),
      listCampoClients(),
      listCampoFluids(),
      listCampoUsers(),
    ]);
  if (!os) notFound();
  const driveListing =
    drivePrefetch ?? (await listCampoOsDriveFiles(os.number));

  const rows = certificatesForOs(os, calibrations);
  const groups = groupCertificatesByKind(rows);
  const withJob = rows.filter((r) => r.hasCalibration).length;
  const listedClients = clientList.map((c) => clientFromRaw(c.raw));
  const fluidCatalog = fluids.map((f) => fluidFromRaw(f.raw));
  const rawSlots = Array.isArray(os.raw.calibrationSlots)
    ? os.raw.calibrationSlots
    : [];

  const candidates = rows.filter((row) => row.hasCalibration);
  const prepared = await mapPool(candidates, 6, async (row) => {
    const slot = row.slot;
    const jobId = row.job?.id || slot.jobId;
    if (!jobId) return null;
    const full = await getCampoCalibration(jobId);
    const calibration = full || row.job;
    if (!calibration) return null;
    const workbench = buildCalibrationWorkbench(calibration.raw);
    if (!workbench.hasAny) return null;

    const rawJob = jobFromJson(calibration.raw);
    const hit = findClient(listedClients, rawJob);
    let client: CertClient | null = hit;
    if (hit?.id) {
      const fullClient = await getCampoClient(hit.id);
      if (fullClient) client = clientFromRaw(fullClient.raw);
    }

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
        };

    const job: CalibrationJob = enrichFluidFromCatalog(
      prepareCertificateJob(rawJob, slotMap, client),
      fluidCatalog,
    );

    return {
      job,
      client,
      meta: {
        number: job.number.trim() || job.id,
        date: job.calibrationDate.trim() || dateBr(job.createdAt),
        issued: dateBr(job.updatedAt ?? job.createdAt),
      },
    } satisfies LivroBookCert;
  });

  const bookCerts = prepared.filter((item): item is LivroBookCert => !!item);
  const requesterName =
    bookCerts
      .map((item) => item.job.serviceRequester.trim())
      .find((value) => value) ||
    bookCerts
      .map((item) => item.client?.requester?.trim() || "")
      .find((value) => value) ||
    "";

  const cargos = users
    .filter((u) => u.name.trim())
    .map((u) => ({
      name: u.name,
      cargo: u.cargo.trim() || DEFAULT_TECHNICIAN_CARGO,
    }));

  const issuedDate = dateBr(new Date());

  return (
    <div>
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/os/${os.id}/documentos`}
          className="text-sm text-navy/60 hover:text-navy"
        >
          ← Documentos da OS
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <LivroBookViewer
            osId={os.id}
            osNumber={os.number}
            clientName={os.clientName}
            requesterName={requesterName}
            issuedDate={issuedDate}
            certs={bookCerts}
            cargos={cargos}
          />
          <a
            href={campoAppUrl()}
            target="_blank"
            rel="noreferrer"
            className="rounded-xl border border-navy/15 bg-white px-3 py-2 text-sm font-medium text-navy hover:bg-paper"
          >
            Abrir no GS Campo ↗
          </a>
        </div>
      </div>

      <div className="no-print mb-6">
        <OsDrivePanel listing={driveListing} focus="book" />
      </div>

      <div className="no-print mb-6 rounded-2xl border border-navy/10 bg-white px-4 py-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brass">
          Book no sistema
        </p>
        <p className="mt-1 font-serif text-lg text-navy">
          Livro de certificados · OS GS {os.number}
        </p>
        <p className="mt-1 text-sm text-navy/55">
          Mesma estrutura do GS Campo: capa, local, tipo e cada certificado. Use
          o botão dourado para montar e imprimir/salvar o PDF.
        </p>
        <p className="mt-2 text-sm text-navy/55">
          Os PDFs listados no Drive acima são versões já salvas. Se a capa
          ainda estiver com logo esticado (layout antigo), gere de novo com o
          botão dourado e substitua o arquivo na pasta Book da OS.
        </p>
      </div>

      <article className="overflow-hidden rounded-3xl border border-navy/10 bg-white shadow-[0_12px_32px_rgba(12,31,51,0.06)]">
        <header className="bg-navy px-8 py-10 text-paper">
          <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-brass">
            GS Soluções Técnicas
          </p>
          <h1 className="mt-4 font-serif text-4xl leading-tight">
            Livro de certificados
          </h1>
          <p className="mt-3 text-lg text-paper/70">OS GS {os.number}</p>
          <p className="mt-6 max-w-2xl text-sm leading-7 text-paper/65">
            {os.clientName || "Cliente"}
            {os.technicianName ? ` · ${os.technicianName}` : ""}
            {os.startsAt
              ? ` · ${new Date(os.startsAt).toLocaleDateString("pt-BR")}`
              : ""}
          </p>
          <p className="mt-4 max-w-2xl text-sm text-paper/55">
            {bookCerts.length > 0
              ? `${bookCerts.length} certificado(s) prontos para gerar o book no sistema (capa, locais, tipos e PDFs iguais ao app).`
              : "Nenhum certificado com calibração preenchida para montar o book aqui."}
          </p>
        </header>

        <div className="px-8 py-8">
          <h2 className="font-serif text-2xl text-navy">Sumário</h2>
          <p className="mt-2 text-sm text-navy/55">
            {rows.length} certificado(s) · {withJob} com calibração na planilha ·{" "}
            {bookCerts.length} no book
          </p>

          <div className="mt-6 space-y-5">
            {groups.map((group) => (
              <section key={group.kind}>
                <h3 className="border-b border-navy/10 pb-2 font-semibold text-navy">
                  {group.label} · {group.items.length}
                  <span className="ml-2 text-sm font-normal text-navy/45">
                    {group.stats}
                  </span>
                </h3>
                <ol className="mt-3 space-y-2">
                  {group.items.map((row, index) => {
                    const slot = row.slot;
                    const consult = publicCertUrl({
                      number: slot.certificateNumber || row.job?.number,
                      jobId: row.job?.id || slot.jobId,
                      osId: os.id,
                    });
                    return (
                      <li
                        key={slot.id}
                        className="flex flex-wrap items-baseline justify-between gap-2 text-sm"
                      >
                        <span className="text-navy">
                          {index + 1}. Cert. {slot.certificateNumber || "—"}
                          {slot.equipmentTag
                            ? ` · TAG ${slot.equipmentTag}`
                            : ""}
                          {slot.serialNumber
                            ? ` · N/S ${slot.serialNumber}`
                            : ""}
                          {!row.hasCalibration ? (
                            <span className="text-warn"> · sem calibração</span>
                          ) : null}
                        </span>
                        {row.hasCalibration ? (
                          <Link
                            href={`/os/${os.id}/certificados/${encodeURIComponent(slot.id)}`}
                            className="text-xs text-navy/45 hover:text-navy"
                          >
                            ver no sistema
                          </Link>
                        ) : (
                          <a
                            href={consult}
                            className="text-xs text-navy/35"
                            target="_blank"
                            rel="noreferrer"
                          >
                            consulta
                          </a>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </section>
            ))}
          </div>

          {withJob > 0 ? (
            <section className="mt-10">
              <h2 className="font-serif text-2xl text-navy">
                Com calibração na planilha
              </h2>
              <ul className="mt-4 space-y-2">
                {rows
                  .filter((r) => r.hasCalibration && r.job)
                  .map((row) => (
                    <li
                      key={row.job!.id}
                      className="rounded-xl border border-navy/10 px-4 py-3 text-sm"
                    >
                      <span className="font-semibold text-navy">
                        {row.job!.number || row.slot.certificateNumber}
                      </span>
                      <span className="text-navy/55">
                        {" "}
                        · {kindLabel(row.job!.kind || row.slot.kind)} ·{" "}
                        {row.job!.status}
                      </span>
                    </li>
                  ))}
              </ul>
            </section>
          ) : null}
        </div>
      </article>
    </div>
  );
}
