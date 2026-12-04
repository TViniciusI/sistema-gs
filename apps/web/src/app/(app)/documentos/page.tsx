import Link from "next/link";
import { DocumentosBoard } from "@/components/documentos/documentos-board";
import {
  RhHubTabs,
  type RhHubTab,
} from "@/components/documentos/rh-hub-tabs";
import { EquipeHorasPanel } from "@/components/equipe/equipe-horas-panel";
import { EquipePeopleBoard } from "@/components/equipe/equipe-people-board";
import { PageHeader } from "@/components/ui";
import { getProfile } from "@/lib/auth";
import { listCampoStaffDocs, listCampoUsers } from "@/lib/campo-data";
import {
  buildEquipeHorasRows,
  currentYearMonth,
  listFieldTechnicians,
} from "@/lib/campo-data/equipe-horas";

export const dynamic = "force-dynamic";

function parseTab(raw: string | undefined): RhHubTab {
  if (
    raw === "ativos" ||
    raw === "inativos" ||
    raw === "pendentes" ||
    raw === "horas" ||
    raw === "funcionarios"
  ) {
    return raw === "funcionarios" ? "ativos" : raw;
  }
  return "documentos";
}

export default async function DocumentosPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; tech?: string; month?: string }>;
}) {
  const params = await searchParams;
  const [profile, docs, users] = await Promise.all([
    getProfile(),
    listCampoStaffDocs(),
    listCampoUsers(),
  ]);

  const mineEmail = (profile?.email || "").toLowerCase();
  const isOffice =
    profile?.role === "admin" || profile?.role === "office";
  // Colaborador só vê a própria pasta de documentos.
  const tab = isOffice ? parseTab(params.tab) : "documentos";
  const visible = isOffice
    ? docs
    : docs.filter((d) => d.staffEmail === mineEmail);

  const pending = visible.filter(
    (d) => d.requiresSignature && !d.signedAt,
  ).length;

  const ativos = users.filter(
    (u) => u.active && u.status.trim().toLowerCase() !== "recusado",
  );
  const inativos = users.filter((u) => !u.active);
  const pendentesAcesso = users.filter(
    (u) => u.status.trim().toLowerCase() === "pendente",
  );
  const fieldTechs = listFieldTechnicians(users);

  const month =
    params.month && /^\d{4}-\d{2}$/.test(params.month)
      ? params.month
      : currentYearMonth();

  const horas =
    tab === "horas"
      ? await buildEquipeHorasRows({
          users,
          techFilter: params.tech,
          month,
        })
      : null;

  const people =
    tab === "ativos"
      ? ativos
      : tab === "inativos"
        ? inativos
        : tab === "pendentes"
          ? pendentesAcesso
          : [];

  const title =
    tab === "documentos"
      ? "Documentos RH"
      : tab === "horas"
        ? "Horas de campo"
        : "Funcionários";

  const description =
    tab === "documentos"
      ? pending > 0
        ? `${pending} pendente(s) de assinatura — documentos agrupados por funcionário.`
        : isOffice
          ? "Holerites e anexos por funcionário. Anexe na ficha de cada pessoa."
          : "Seus holerites e documentos — assine os pendentes com o mesmo login do GS Campo."
      : tab === "horas"
        ? "Horas lançadas pelos técnicos de campo."
        : "Cadastro, permissões e ficha com holerites. Documentos ficam na aba Documentos.";

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="RH"
        title={title}
        description={description}
        action={
          tab === "documentos" && isOffice ? (
            <Link
              href="/documentos?tab=ativos"
              className="rounded-xl bg-brass px-4 py-2.5 text-sm font-semibold text-navy hover:bg-brass-2"
            >
              Ver funcionários
            </Link>
          ) : tab !== "documentos" && tab !== "horas" ? (
            <Link
              href="/documentos"
              className="rounded-xl border border-navy/15 bg-white px-4 py-2.5 text-sm font-medium text-navy hover:bg-paper"
            >
              Ver documentos
            </Link>
          ) : null
        }
      />

      {isOffice ? (
        <RhHubTabs
          active={tab}
          counts={{
            documentos: visible.length,
            ativos: ativos.length,
            inativos: inativos.length,
            pendentes: pendentesAcesso.length,
            tecnicos: fieldTechs.length,
          }}
        />
      ) : null}

      {tab === "documentos" ? (
        <DocumentosBoard
          staff={users.map((u) => ({
            email: u.email,
            name: u.name,
            login: u.login,
          }))}
          docs={visible.map((doc) => ({
            id: doc.id,
            name: doc.name,
            staffEmail: doc.staffEmail,
            kind: doc.kind,
            createdAt: doc.createdAt,
            requiresSignature: doc.requiresSignature,
            signedAt: doc.signedAt,
            signedBy: doc.signedBy,
            path: doc.path,
          }))}
        />
      ) : tab === "horas" && horas ? (
        <EquipeHorasPanel
          technicians={horas.technicians.map((u) => ({
            name: u.name,
            email: u.email,
            login: u.login,
          }))}
          selectedName={horas.selected?.name || null}
          month={month}
          rows={horas.rows}
          basePath="/documentos"
        />
      ) : (
        <EquipePeopleBoard
          canAdmin={isOffice}
          people={people.map((u) => ({
            email: u.email,
            login: u.login,
            name: u.name,
            phone: u.phone,
            role: u.role,
            status: u.status,
            active: u.active,
            permissions: u.permissions,
            cargo: u.cargo,
            funcao: u.funcao,
          }))}
          empty={
            tab === "pendentes"
              ? "Nenhum acesso pendente."
              : tab === "inativos"
                ? "Nenhum funcionário inativo."
                : "Nenhum funcionário ativo."
          }
        />
      )}
    </div>
  );
}
