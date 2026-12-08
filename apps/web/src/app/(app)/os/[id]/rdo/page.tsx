import Link from "next/link";
import { notFound } from "next/navigation";
import { OsDrivePanel } from "@/components/os/os-drive-panel";
import { RdoPrintBoard } from "@/components/os/rdo-print-board";
import { PageHeader } from "@/components/ui";
import {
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
  const initialSelectedIds =
    fromList.length > 0
      ? fromList
      : rdoFilter
        ? [rdoFilter]
        : rdos.map((r) => r.id);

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

      <RdoPrintBoard
        osId={os.id}
        osNumber={os.number}
        clientName={os.clientName || text(rdoMeta.client)}
        technicianName={os.technicianName}
        meta={meta}
        rdos={rdos}
        initialSelectedIds={initialSelectedIds}
        driveFiles={drive.files}
        folderUrl={drive.folderUrl}
        defaultMailTo={defaultMailTo}
        fillHref={`/campo/os/${os.id}/rdo`}
      />
    </div>
  );
}
