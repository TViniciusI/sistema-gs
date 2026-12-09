import Link from "next/link";
import { notFound } from "next/navigation";
import { RdoForm } from "@/components/campo/rdo-form";
import { PageHeader } from "@/components/ui";
import { getProfile } from "@/lib/auth";
import {
  canFillRdoStatus,
  getCampoOrder,
  isoToDateInput,
  osTeamNames,
  parseOsRdos,
  todayIsoDateSp,
} from "@/lib/campo-data";

export const dynamic = "force-dynamic";

export default async function CampoOsRdoFormPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ rdo?: string }>;
}) {
  const { id } = await params;
  const { rdo: rdoFilter } = await searchParams;
  const [profile, os] = await Promise.all([getProfile(), getCampoOrder(id)]);
  if (!os) notFound();

  const canFill = canFillRdoStatus(os.status);
  const rdos = parseOsRdos(os);
  const existing = rdoFilter
    ? rdos.find((r) => r.id === rdoFilter) || null
    : null;

  const team = osTeamNames(os, profile?.full_name);
  const defaultResponsible =
    existing?.responsibleName ||
    profile?.full_name ||
    team[0] ||
    os.technicianName ||
    "";

  if (!canFill) {
    return (
      <div>
        <PageHeader
          eyebrow="Área do técnico"
          title={`RDO · OS GS ${os.number}`}
          description="Esta OS não está aberta para preenchimento."
          action={
            <Link
              href={`/campo/os/${os.id}`}
              className="rounded-xl border border-navy/15 bg-white px-4 py-2.5 text-sm font-medium text-navy hover:bg-paper"
            >
              Voltar à OS
            </Link>
          }
        />
        <div className="rounded-3xl border border-dashed border-navy/15 bg-white px-4 py-10 text-center text-sm text-muted">
          Status atual: {os.status}. Peça para reabrir a OS se precisar lançar
          outro RDO.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Área do técnico"
        title={`RDO · OS GS ${os.number}`}
        description={
          existing
            ? "Edite o relatório do dia e salve — grava na mesma planilha do app."
            : "Preencha o relatório de serviço do dia — igual ao fluxo do app."
        }
        action={
          <Link
            href={`/campo/os/${os.id}`}
            className="rounded-xl border border-navy/15 bg-white px-4 py-2.5 text-sm font-medium text-navy hover:bg-paper"
          >
            Voltar à OS
          </Link>
        }
      />

      <RdoForm
        osId={os.id}
        osNumber={os.number}
        rdoId={existing?.id}
        defaultDate={
          existing?.date ? isoToDateInput(existing.date) : todayIsoDateSp()
        }
        defaultClockIn={existing?.clockIn}
        defaultLunchStart={existing?.lunchStart}
        defaultLunchEnd={existing?.lunchEnd}
        defaultClockOut={existing?.clockOut}
        defaultDescription={existing?.description}
        defaultNotes={existing?.notes}
        defaultResponsible={defaultResponsible}
        defaultSigned={existing ? existing.signed : true}
        responsibleOptions={team}
      />
    </div>
  );
}
