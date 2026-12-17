import Link from "next/link";
import { notFound } from "next/navigation";
import { formatCnpj } from "@gs/shared";
import { PageHeader } from "@/components/ui";
import { ChangeMeta } from "@/components/ui/change-meta";
import { getCampoClient, listCampoClients, listCampoFluids } from "@/lib/campo-data";
import { buildClientNameSuggestions } from "@/lib/campo-data/client-name-suggestions";
import { toFluidOptions } from "@/lib/campo-data/fluid-options";
import { FluidsProvider } from "@/components/clientes/fluids-context";
import {
  assemblySubtitle,
  assemblyTitle,
  groupCampoClientSystems,
} from "@/lib/campo-data/client-groups";
import { draftFromSystem } from "@/lib/campo-data/client-systems";
import { AddSystemForm } from "@/components/clientes/add-system-form";
import { EditSystemButton } from "@/components/clientes/edit-system-button";
import { DeleteSystemButton } from "../delete-system-button";
import { ClientEditForm } from "./edit-form";

export const dynamic = "force-dynamic";

function instrumentLine(raw: unknown): string {
  const item =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const tag = String(item.tag || item.equipmentTag || "");
  const serial = String(item.serialNumber || item.serial || "");
  const kind = String(item.equipmentType || item.kind || "");
  return [kind, tag && `TAG ${tag}`, serial && `N/S ${serial}`]
    .filter(Boolean)
    .join(" · ");
}

function instrumentsForSystem(
  equipment: unknown[],
  systemId: string,
  systemInstruments: unknown[] | undefined,
) {
  const fromSystem = Array.isArray(systemInstruments) ? systemInstruments : [];
  if (fromSystem.length > 0) return fromSystem;
  return equipment.filter((item) => {
    if (!item || typeof item !== "object") return false;
    return (
      String((item as Record<string, unknown>).systemId ?? "") === systemId
    );
  });
}

export default async function ClienteDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [client, fluids, allClients] = await Promise.all([
    getCampoClient(id),
    listCampoFluids().catch(() => []),
    listCampoClients().catch(() => []),
  ]);
  if (!client) notFound();
  const fluidOptions = toFluidOptions(fluids);
  const nameSuggestions = buildClientNameSuggestions(allClients);

  const groups = groupCampoClientSystems(client.systems);
  const equipment = Array.isArray(client.equipment) ? client.equipment : [];

  const place = [client.city, client.state].filter(Boolean).join("/") || "—";
  const baseLine = [
    client.baseName,
    client.baseCargo,
    client.basePhone,
    client.baseEmail,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <FluidsProvider fluids={fluidOptions}>
      <div className="space-y-6">
        <PageHeader
          eyebrow="Cadastros"
          title={client.name || "Cliente"}
          description={
            client.cnpj
              ? `CNPJ ${formatCnpj(client.cnpj)} · cadastro GS Campo`
              : "Cadastro GS Campo"
          }
          action={
            <div className="flex flex-wrap items-center gap-2">
              {client.payloadLight ? (
                <span className="rounded-full bg-warn/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-warn">
                  Resumo
                </span>
              ) : null}
              <Link
                href="/clientes"
                className="rounded-xl border border-navy/15 bg-white px-4 py-2.5 text-sm font-medium text-navy hover:bg-paper"
              >
                Voltar
              </Link>
            </div>
          }
        />

        <section className="rounded-3xl border border-navy/10 bg-white p-5 md:p-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brass">
            Resumo
          </p>
          <ChangeMeta raw={client.raw} className="mt-2" />
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl bg-paper px-4 py-3">
              <p className="text-[10px] uppercase tracking-wide text-navy/45">
                Cidade
              </p>
              <p className="mt-1 text-sm font-medium text-navy">{place}</p>
            </div>
            <div className="rounded-2xl bg-paper px-4 py-3">
              <p className="text-[10px] uppercase tracking-wide text-navy/45">
                Solicitante
              </p>
              <p className="mt-1 text-sm font-medium text-navy">
                {client.requester || "—"}
              </p>
            </div>
            <div className="rounded-2xl bg-paper px-4 py-3">
              <p className="text-[10px] uppercase tracking-wide text-navy/45">
                Base
              </p>
              <p className="mt-1 text-sm font-medium text-navy">
                {baseLine || "—"}
              </p>
            </div>
            <div className="rounded-2xl bg-paper px-4 py-3">
              <p className="text-[10px] uppercase tracking-wide text-navy/45">
                Sistemas
              </p>
              <p className="mt-1 text-sm font-medium text-navy">
                {client.payloadLight
                  ? "Abrir carregou resumo"
                  : `${client.systems.length} conjunto(s)`}
              </p>
            </div>
          </div>
          {client.sites.length > 0 ? (
            <p className="mt-4 text-sm text-navy/55">
              Sites: {client.sites.join(", ")}
            </p>
          ) : null}
        </section>

        <section className="rounded-3xl border border-navy/10 bg-white p-5 md:p-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brass">
            Cadastro
          </p>
          <h2 className="mt-1 font-serif text-xl text-navy">Editar dados</h2>
          <p className="mt-2 mb-4 text-sm text-navy/55">
            Contato e base — grava na mesma planilha do GS Campo.
          </p>
          <ClientEditForm
            clientId={client.id}
            suggestions={{
              requesters: nameSuggestions.requesters,
              baseNames: nameSuggestions.baseNames,
              cargos: nameSuggestions.cargos,
              services: nameSuggestions.services,
            }}
            defaults={{
              name: client.name,
              requester: client.requester,
              city: client.city,
              state: client.state,
              baseName: client.baseName,
              baseCargo: client.baseCargo,
              baseEmail: client.baseEmail,
              basePhone: client.basePhone,
              sites: client.sites.join("|"),
            }}
          />
        </section>

        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brass">
                Equipamentos
              </p>
              <h2 className="mt-1 font-serif text-xl text-navy">
                Sistemas e instrumentos
              </h2>
              <p className="mt-1 max-w-2xl text-sm text-navy/55">
                Cada sistema agrupa os conjuntos (preset, transmissor, PT100,
                densímetro ou malha), como no app. Use Editar para alterar um
                conjunto. Alterações gravam na planilha e o GS Campo recebe no
                sync.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-sm text-navy/50">
                {client.systems.length} conjunto(s) · {groups.length} sistema(s)
              </p>
              <AddSystemForm clientId={client.id} />
            </div>
          </div>

          {groups.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-navy/15 bg-white px-4 py-12 text-center text-sm text-muted">
              Nenhum sistema neste cliente
              {client.payloadLight ? " (resumo incompleto no Drive)." : "."}
            </div>
          ) : (
            groups.map((group) => (
              <article
                key={group.key}
                className="rounded-3xl border border-navy/10 bg-white p-4 shadow-[0_8px_24px_rgba(12,31,51,0.04)] md:p-5"
              >
                <div className="border-b border-navy/10 pb-3">
                  <h3 className="font-serif text-lg text-navy">
                    {group.title}
                  </h3>
                  {group.subtitle ? (
                    <p className="mt-1 text-xs text-navy/55">
                      {group.subtitle}
                    </p>
                  ) : null}
                </div>

                <ul className="divide-y divide-navy/10">
                  {group.systems.map((system) => {
                    const title = assemblyTitle(system);
                    const instruments = instrumentsForSystem(
                      equipment,
                      system.id,
                      system.instruments,
                    );
                    return (
                      <li key={system.id} className="py-3">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-semibold text-navy">{title}</p>
                            <p className="mt-1 text-sm leading-6 text-navy/70">
                              {assemblySubtitle(system) ||
                                "Sem detalhes cadastrados."}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <EditSystemButton
                              clientId={client.id}
                              label={title}
                              initial={draftFromSystem(system, equipment)}
                            />
                            <DeleteSystemButton
                              clientId={client.id}
                              systemId={system.id}
                              label={title}
                            />
                          </div>
                        </div>
                        {instruments.length > 0 ? (
                          <ul className="mt-2 space-y-1 text-sm text-navy/75">
                            {instruments.map((raw, index) => (
                              <li key={`${system.id}-eq-${index}`}>
                                {instrumentLine(raw) || "Instrumento"}
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>

                <div className="mt-3">
                  <AddSystemForm
                    clientId={client.id}
                    template={{
                      systemType: group.systemType,
                      installLocation: group.installLocation,
                      tag: group.tag,
                    }}
                    buttonLabel="+ Incluir equipamento neste sistema"
                    formTitle={`Incluir equipamento em ${group.title}`}
                  />
                </div>
              </article>
            ))
          )}
        </section>
      </div>
    </FluidsProvider>
  );
}
