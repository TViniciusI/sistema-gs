import Link from "next/link";
import { notFound } from "next/navigation";
import { CampoOsRdoPanel } from "@/components/campo/campo-os-rdo-panel";
import { OsAttachForm } from "@/components/campo/os-attach-form";
import { PageHeader, StatusPill } from "@/components/ui";
import {
  canFillRdoStatus,
  getCampoOrder,
  listCampoOsDriveFiles,
  parseOsRdos,
  resolveCampoOsNumber,
} from "@/lib/campo-data";
import {
  campoOsStatusLabel,
  campoOsStatusTone,
} from "@/lib/campo-data/labels";

export const dynamic = "force-dynamic";

function text(value: unknown) {
  return String(value ?? "").trim();
}

export default async function CampoOsHubPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const { id } = await params;
  const { saved } = await searchParams;
  const osNumber = await resolveCampoOsNumber(id);
  const [os, drivePrefetch] = await Promise.all([
    getCampoOrder(id),
    osNumber
      ? listCampoOsDriveFiles(osNumber)
      : Promise.resolve(null),
  ]);
  if (!os) notFound();

  const drive =
    drivePrefetch ?? (await listCampoOsDriveFiles(os.number));
  const rdoMeta =
    os.raw.rdo && typeof os.raw.rdo === "object"
      ? (os.raw.rdo as Record<string, unknown>)
      : {};
  const rdos = parseOsRdos(os);
  const canFill = canFillRdoStatus(os.status);
  const site =
    text(rdoMeta.site) ||
    [rdoMeta.city, rdoMeta.state].filter(Boolean).join("/") ||
    text(rdoMeta.baseName);
  const defaultMailTo =
    text(rdoMeta.baseEmail) || text(os.raw.baseEmail) || "";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Área do técnico"
        title={`OS GS ${os.number}`}
        description={
          os.clientName || text(rdoMeta.client) || "Ordem de serviço"
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill
              label={campoOsStatusLabel(os.status)}
              tone={campoOsStatusTone(os.status)}
            />
            <Link
              href="/campo"
              className="rounded-xl border border-navy/15 bg-white px-4 py-2.5 text-sm font-medium text-navy hover:bg-paper"
            >
              Voltar
            </Link>
          </div>
        }
      />

      {saved ? (
        <div className="rounded-2xl border border-ok/25 bg-ok/5 px-4 py-3 text-sm text-navy">
          RDO salvo. Você pode marcar os dias para imprimir ou enviar por
          e-mail.
        </div>
      ) : null}

      <section className="rounded-3xl border border-navy/10 bg-white p-5 md:p-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brass">
          Serviço
        </p>
        <h2 className="mt-1 font-serif text-2xl text-navy">
          {text(rdoMeta.service) || "Serviço de campo"}
        </h2>
        <p className="mt-2 text-sm text-navy/55">
          {[site, os.technicianName].filter(Boolean).join(" · ") ||
            "Sem local / técnico"}
        </p>

        <div className="mt-5 flex flex-wrap gap-2">
          {canFill ? (
            <Link
              href={`/campo/os/${os.id}/rdo`}
              className="rounded-xl bg-brass px-4 py-2.5 text-sm font-semibold text-navy hover:bg-brass-2"
            >
              Preencher RDO de hoje
            </Link>
          ) : (
            <span className="rounded-xl border border-navy/15 px-4 py-2.5 text-sm text-navy/55">
              OS fechada para novo RDO
            </span>
          )}
          <Link
            href={`/os/${os.id}/adesivos`}
            className="rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-brass hover:bg-navy-2"
          >
            Imprimir adesivos
          </Link>
          <a
            href="#anexar"
            className="rounded-xl border border-navy/15 bg-white px-4 py-2.5 text-sm font-medium text-navy hover:bg-paper"
          >
            Anexar arquivos
          </a>
          <a
            href="#rdos"
            className="rounded-xl border border-navy/15 bg-white px-4 py-2.5 text-sm font-medium text-navy hover:bg-paper"
          >
            Imprimir / e-mail RDO
          </a>
          <Link
            href={`/os/${os.id}`}
            className="rounded-xl border border-navy/15 bg-white px-4 py-2.5 text-sm font-medium text-navy hover:bg-paper"
          >
            Ficha da OS
          </Link>
        </div>
      </section>

      <section id="rdos" className="scroll-mt-6 space-y-3">
        <div>
          <h2 className="font-serif text-xl text-navy">RDOs desta OS</h2>
          <p className="mt-1 text-sm text-navy/55">
            Marque os dias que quer imprimir ou enviar por e-mail.
          </p>
        </div>
        <CampoOsRdoPanel
          osId={os.id}
          osNumber={os.number}
          clientName={os.clientName || text(rdoMeta.client)}
          canFill={canFill}
          rdos={rdos}
          driveFiles={drive.files}
          folderUrl={drive.folderUrl}
          defaultMailTo={defaultMailTo}
        />
      </section>

      <section id="anexar" className="scroll-mt-6">
        <OsAttachForm osId={os.id} />
        {drive.folderUrl ? (
          <p className="mt-3 text-sm text-navy/55">
            Pasta da OS:{" "}
            <a
              href={drive.folderUrl}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-navy underline"
            >
              abrir no Drive ↗
            </a>
          </p>
        ) : null}
      </section>
    </div>
  );
}
