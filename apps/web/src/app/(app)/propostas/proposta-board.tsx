"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { formatCnpj } from "@gs/shared";
import {
  PROPOSAL_STATUS_LABELS,
  formatDateBr,
  type ProposalStatus,
} from "@/lib/proposta/model";
import {
  listStoredProposals,
  patchProposalStatus,
  type ProposalListItem,
} from "@/lib/proposta/storage";

export type PropostaBoardItem = {
  id: string;
  name: string;
  cnpj: string;
  place: string;
};

type StatusTab = "todas" | "emitidas" | "aprovadas" | "canceladas";

const STATUS_TABS: Array<{ id: StatusTab; label: string }> = [
  { id: "todas", label: "Todas" },
  { id: "emitidas", label: "Emitidas" },
  { id: "aprovadas", label: "Aprovadas" },
  { id: "canceladas", label: "Canceladas" },
];

function matchesTab(status: ProposalStatus, tab: StatusTab): boolean {
  if (tab === "todas") return true;
  if (tab === "emitidas") return status === "emitida";
  if (tab === "aprovadas") return status === "aprovada";
  return status === "cancelada";
}

function statusTone(status: ProposalStatus): string {
  switch (status) {
    case "aprovada":
      return "bg-emerald-50 text-emerald-800 border-emerald-200";
    case "emitida":
      return "bg-brass/15 text-navy border-brass/40";
    case "cancelada":
      return "bg-red-50 text-red-700 border-red-200";
    default:
      return "bg-navy/5 text-navy/70 border-navy/10";
  }
}

const subscribeNothing = () => () => {};

export function PropostaBoard({ clients }: { clients: PropostaBoardItem[] }) {
  const mounted = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<StatusTab>("todas");
  const [tick, setTick] = useState(0);

  const proposals = useMemo(() => {
    if (!mounted) return [] as ProposalListItem[];
    void tick;
    return listStoredProposals();
  }, [mounted, tick]);

  const counts = useMemo(() => {
    let emitidas = 0;
    let aprovadas = 0;
    let canceladas = 0;
    for (const item of proposals) {
      if (item.status === "emitida") emitidas += 1;
      if (item.status === "aprovada") aprovadas += 1;
      if (item.status === "cancelada") canceladas += 1;
    }
    return {
      todas: proposals.length,
      emitidas,
      aprovadas,
      canceladas,
    };
  }, [proposals]);

  const filteredProposals = useMemo(() => {
    const q = query.trim().toLowerCase();
    return proposals.filter((item) => {
      if (!matchesTab(item.status, tab)) return false;
      if (!q) return true;
      return `${item.number} ${item.clientName} ${item.cnpj}`
        .toLowerCase()
        .includes(q);
    });
  }, [proposals, query, tab]);

  const filteredClients = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter((client) =>
      `${client.name} ${client.cnpj} ${client.place}`.toLowerCase().includes(q),
    );
  }, [clients, query]);

  const refresh = () => setTick((n) => n + 1);

  const markStatus = (clientId: string, status: ProposalStatus) => {
    patchProposalStatus(clientId, status);
    refresh();
  };

  return (
    <div className="space-y-5">
      <ol className="grid gap-3 text-sm text-navy/70 md:grid-cols-3">
        {[
          ["1", "Gere a proposta", "Escolha o cliente e complete valores e vazões."],
          ["2", "Cliente aprova", "Envie o PDF e aguarde a aprovação."],
          ["3", "Gere a OS", "Com a aprovação, a OS abre já com os dados do cliente."],
        ].map(([step, title, text]) => (
          <li
            key={step}
            className="rounded-2xl border border-navy/10 bg-white px-4 py-3"
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brass">
              Passo {step}
            </p>
            <p className="mt-1 font-semibold text-navy">{title}</p>
            <p className="mt-1 text-xs leading-5 text-navy/60">{text}</p>
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap items-center gap-2">
        {STATUS_TABS.map((item) => {
          const count =
            item.id === "todas"
              ? counts.todas
              : item.id === "emitidas"
                ? counts.emitidas
                : item.id === "aprovadas"
                  ? counts.aprovadas
                  : counts.canceladas;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={[
                "rounded-xl border px-3.5 py-2 text-sm font-medium transition",
                tab === item.id
                  ? "border-navy bg-navy text-brass"
                  : "border-navy/10 bg-white text-navy/70 hover:border-brass/40",
              ].join(" ")}
            >
              {item.label}
              <span className="ml-2 text-xs opacity-70">{count}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar proposta, cliente ou CNPJ…"
          className="w-full max-w-xl flex-1 rounded-xl border border-navy/10 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brass"
        />
        <Link
          href="/propostas/avulsa"
          className="rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-brass hover:bg-navy-2"
        >
          + Nova proposta avulsa
        </Link>
      </div>

      <section className="space-y-3">
        <div>
          <h2 className="font-serif text-2xl text-navy">Propostas</h2>
          <p className="mt-1 text-sm text-navy/55">
            Lista deste navegador. Imprimir marca como emitida; aprovação e
            cancelamento atualizam a aba.
          </p>
        </div>

        {!mounted ? (
          <div className="rounded-3xl border border-navy/10 bg-white px-4 py-10 text-center text-sm text-muted">
            Carregando propostas…
          </div>
        ) : filteredProposals.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-navy/15 bg-white px-4 py-12 text-center text-sm text-muted">
            Nenhuma proposta nesta aba. Gere a partir de um cliente abaixo.
          </div>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {filteredProposals.map((item) => (
              <article
                key={item.clientId}
                className="rounded-3xl border border-navy/10 bg-white p-5 shadow-[0_10px_28px_rgba(12,31,51,0.04)]"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brass">
                      {item.number}
                      {item.revision ? ` Rev.${item.revision}` : ""}
                    </p>
                    <h3 className="mt-1 font-serif text-xl text-navy">
                      {item.clientName}
                    </h3>
                    <p className="mt-1 text-sm text-navy/60">
                      {item.cnpj ? `CNPJ ${formatCnpj(item.cnpj)}` : "Sem CNPJ"}
                      {item.issueDate
                        ? ` · Emissão ${formatDateBr(item.issueDate)}`
                        : ""}
                    </p>
                  </div>
                  <span
                    className={[
                      "rounded-lg border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide",
                      statusTone(item.status),
                    ].join(" ")}
                  >
                    {PROPOSAL_STATUS_LABELS[item.status]}
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link
                    href={`/propostas/${encodeURIComponent(item.clientId)}`}
                    className="rounded-lg bg-navy px-3 py-2 text-xs font-semibold text-brass hover:bg-navy-2"
                  >
                    Abrir
                  </Link>
                  {item.status !== "emitida" && item.status !== "aprovada" ? (
                    <button
                      type="button"
                      onClick={() => markStatus(item.clientId, "emitida")}
                      className="rounded-lg border border-navy/15 px-3 py-2 text-xs font-semibold text-navy hover:border-brass/40"
                    >
                      Marcar emitida
                    </button>
                  ) : null}
                  {item.status !== "aprovada" && item.status !== "cancelada" ? (
                    <button
                      type="button"
                      onClick={() => markStatus(item.clientId, "aprovada")}
                      className="rounded-lg border border-navy/15 px-3 py-2 text-xs font-semibold text-navy hover:border-brass/40"
                    >
                      Marcar aprovada
                    </button>
                  ) : null}
                  {item.status !== "cancelada" ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          window.confirm(
                            "Marcar esta proposta como cancelada?",
                          )
                        ) {
                          markStatus(item.clientId, "cancelada");
                        }
                      }}
                      className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      Cancelar
                    </button>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3 border-t border-navy/10 pt-5">
        <div>
          <h2 className="font-serif text-2xl text-navy">Nova a partir do cliente</h2>
          <p className="mt-1 text-sm text-navy/55">
            Escolha o cadastro para montar ou reabrir a proposta dele.
          </p>
        </div>

        {filteredClients.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-navy/15 bg-white px-4 py-14 text-center text-sm text-muted">
            Nenhum cliente encontrado. Use “Nova proposta avulsa” para um cliente
            sem cadastro.
          </div>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
            {filteredClients.map((client) => (
              <Link
                key={client.id}
                href={`/propostas/${encodeURIComponent(client.id)}`}
                className="group flex flex-col rounded-3xl border border-navy/10 bg-white p-5 shadow-[0_10px_28px_rgba(12,31,51,0.04)] transition hover:-translate-y-0.5 hover:border-brass/40"
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brass">
                  Cliente
                </p>
                <h3 className="mt-1 line-clamp-2 font-serif text-xl text-navy">
                  {client.name || "Cliente sem nome"}
                </h3>
                <p className="mt-2 text-sm text-navy/60">
                  {client.cnpj ? `CNPJ ${formatCnpj(client.cnpj)}` : "Sem CNPJ"}
                </p>
                <div className="mt-5 flex items-center justify-between border-t border-navy/8 pt-3 text-[11px] font-medium uppercase tracking-wide text-navy/45">
                  <span>{client.place || "Sem cidade"}</span>
                  <span className="rounded-lg bg-navy px-2.5 py-1.5 font-semibold text-brass group-hover:bg-navy-2">
                    Gerar proposta
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
