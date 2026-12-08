import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader, Panel, StatusPill } from "@/components/ui";
import {
  canFillRdoStatus,
  formatRdoDate,
  getCampoOrder,
  parseOsRdos,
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
  const os = await getCampoOrder(id);
  if (!os) notFound();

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
          RDO salvo. Você pode imprimir o relatório ou preencher outro dia.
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
          <Link
            href={`/os/${os.id}/rdo`}
            className="rounded-xl border border-navy/15 bg-white px-4 py-2.5 text-sm font-medium text-navy hover:bg-paper"
          >
            Ver / imprimir RDO
          </Link>
          <Link
            href={`/os/${os.id}`}
            className="rounded-xl border border-navy/15 bg-white px-4 py-2.5 text-sm font-medium text-navy hover:bg-paper"
          >
            Ficha da OS
          </Link>
        </div>
      </section>

      <Panel>
        <h2 className="font-serif text-xl text-navy">RDOs desta OS</h2>
        <p className="mt-1 text-sm text-navy/55">
          {rdos.length === 0
            ? "Ainda não há relatório de serviço. Preencha o primeiro RDO."
            : `${rdos.length} dia(s) registrado(s).`}
        </p>

        {rdos.length === 0 ? null : (
          <ul className="mt-4 divide-y divide-navy/8">
            {rdos.map((rdo, index) => (
              <li
                key={rdo.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <p className="font-medium text-navy">
                    Dia {index + 1}
                    {rdo.date ? ` · ${formatRdoDate(rdo.date)}` : ""}
                  </p>
                  <p className="text-sm text-navy/55">
                    {rdo.responsibleName || "Sem responsável"}
                    {rdo.clockIn || rdo.clockOut
                      ? ` · ${rdo.clockIn || "—"}–${rdo.clockOut || "—"}`
                      : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {canFill ? (
                    <Link
                      href={`/campo/os/${os.id}/rdo?rdo=${encodeURIComponent(rdo.id)}`}
                      className="rounded-xl border border-navy/15 px-3 py-2 text-sm font-medium text-navy hover:bg-paper"
                    >
                      Editar
                    </Link>
                  ) : null}
                  <Link
                    href={`/os/${os.id}/rdo?rdo=${encodeURIComponent(rdo.id)}`}
                    className="rounded-xl bg-navy px-3 py-2 text-sm font-semibold text-brass hover:bg-navy-2"
                  >
                    Imprimir
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
