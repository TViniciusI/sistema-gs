import Link from "next/link";
import { notFound } from "next/navigation";
import { OsDrivePanel } from "@/components/os/os-drive-panel";
import { RdoSelectControls } from "@/components/os/rdo-print-board";
import { RdoServiceReport } from "@/components/os/rdo-service-report";
import { PageHeader } from "@/components/ui";
import {
  findDriveRdoForDate,
  getCampoOrder,
  listCampoOsDriveFiles,
  parseOsRdoMeta,
  parseOsRdos,
  resolveCampoOsNumber,
} from "@/lib/campo-data";

export const dynamic = "force-dynamic";

function text(value: unknown) {
  return String(value ?? "").trim();
}

export default async function OsRdoPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ rdo?: string; rdos?: string }>;
}) {
  const { id } = await params;
  const { rdo: rdoFilter, rdos: rdosFilter } = await searchParams;
  const osNumber = await resolveCampoOsNumber(id);
  const [os, drivePrefetch] = await Promise.all([
    getCampoOrder(id),
    osNumber
      ? listCampoOsDriveFiles(osNumber)
      : Promise.resolve(null),
  ]);
  if (!os) notFound();

  const meta = parseOsRdoMeta(os);
  const rdos = parseOsRdos(os);
  const drive =
    drivePrefetch ?? (await listCampoOsDriveFiles(os.number));

  const fromList = String(rdosFilter || "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
  const selectedIds =
    fromList.length > 0
      ? fromList.filter((idValue) => rdos.some((r) => r.id === idValue))
      : rdoFilter && rdos.some((r) => r.id === rdoFilter)
        ? [rdoFilter]
        : rdos.map((r) => r.id);

  const selectedList = rdos.filter((r) => selectedIds.includes(r.id));
  const selectedPdf =
    selectedList.length === 1
      ? findDriveRdoForDate(drive.files, selectedList[0].date)
      : null;

  const rdoMeta =
    os.raw.rdo && typeof os.raw.rdo === "object"
      ? (os.raw.rdo as Record<string, unknown>)
      : {};
  const defaultMailTo =
    text(rdoMeta.baseEmail) || text(os.raw.baseEmail) || "";

  return (
    <div className="space-y-6">
      <div className="no-print">
        <PageHeader
          eyebrow="Campo"
          title={`RDO · OS GS ${os.number}`}
          description="Selecione quais dias imprimir ou enviar por e-mail. Só os marcados entram na impressão."
          action={
            <div className="flex flex-wrap gap-2">
              <Link
                href={`/campo/os/${os.id}`}
                className="rounded-xl border border-navy/15 bg-white px-4 py-2.5 text-sm font-medium text-navy hover:bg-paper"
              >
                Área do técnico
              </Link>
              <Link
                href={`/campo/os/${os.id}/rdo`}
                className="rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-paper hover:bg-navy-2"
              >
                Preencher RDO
              </Link>
            </div>
          }
        />
      </div>

      <div className="no-print">
        <OsDrivePanel listing={drive} focus="rdo" />
      </div>

      <RdoSelectControls
        osId={os.id}
        osNumber={os.number}
        clientName={os.clientName || text(rdoMeta.client)}
        rdos={rdos.map((r) => ({ id: r.id, date: r.date }))}
        selectedIds={selectedIds}
        driveFiles={drive.files}
        folderUrl={drive.folderUrl}
        defaultMailTo={defaultMailTo}
        fillHref={`/campo/os/${os.id}/rdo`}
        selectedPdfUrl={selectedPdf?.url}
      />

      {selectedList.length === 0 ? (
        <p className="no-print rounded-2xl border border-dashed border-navy/15 bg-white px-4 py-12 text-center text-sm text-muted">
          Marque ao menos um RDO para visualizar e imprimir.
        </p>
      ) : (
        <div className="space-y-8 print:space-y-0">
          <div className="print:hidden space-y-8">
            {selectedList.map((entry) => (
              <RdoServiceReport
                key={`screen-${entry.id}`}
                osNumber={os.number}
                technicianName={os.technicianName}
                meta={meta}
                entry={entry}
              />
            ))}
          </div>
          <div className="hidden print:block">
            {selectedList.map((entry) => (
              <div key={`print-${entry.id}`} className="rdo-print-page">
                <RdoServiceReport
                  osNumber={os.number}
                  technicianName={os.technicianName}
                  meta={meta}
                  entry={entry}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
