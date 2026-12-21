"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { formatCnpj } from "@gs/shared";
import { DeleteProposalButton } from "@/components/proposta/delete-proposal-button";
import type { SavedProposalSummary } from "@/lib/proposta/drive-store";
import { listLocalSavedProposals } from "@/lib/proposta/local-saved";

export type PropostaBoardItem = {
  id: string;
  name: string;
  cnpj: string;
  place: string;
};

export function PropostaBoard({
  clients,
  saved,
  savedError,
  driveFolderUrl,
}: {
  clients: PropostaBoardItem[];
  saved: SavedProposalSummary[];
  savedError: string;
  driveFolderUrl: string;
}) {
  const [query, setQuery] = useState("");
  const [localSaved, setLocalSaved] = useState<SavedProposalSummary[]>([]);
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);

  useEffect(() => {
    setLocalSaved(
      listLocalSavedProposals().map((draft) => ({
        id: draft.id,
        number: draft.number,
        revision: draft.revision,
        clientId: draft.clientId,
        clientName: draft.clientName,
        status: draft.status,
        osNumber: draft.osNumber,
        savedAt: draft.savedAt,
        folder: "",
        jsonName: "",
        pdfName: "",
      })),
    );
  }, [saved]);

  const visibleSaved = useMemo(() => {
    const byId = new Map<string, SavedProposalSummary>();
    for (const item of [...saved, ...localSaved]) {
      if (!byId.has(item.id)) byId.set(item.id, item);
    }
    return [...byId.values()]
      .filter((item) => !hiddenIds.includes(item.id))
      .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  }, [saved, localSaved, hiddenIds]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter((client) =>
      `${client.name} ${client.cnpj} ${client.place}`.toLowerCase().includes(q),
    );
  }, [clients, query]);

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

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brass">
              Propostas salvas
            </p>
            <h2 className="font-serif text-xl text-navy">
              Aguardando aprovação ou já com OS
            </h2>
          </div>
          {driveFolderUrl ? (
            <a
              href={driveFolderUrl}
              target="_blank"
              rel="noreferrer"
              className="text-sm font-medium text-navy underline"
            >
              Abrir pasta Propostas
            </a>
          ) : null}
        </div>
        {savedError ? (
          <p className="rounded-2xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
            {savedError}
          </p>
        ) : null}
        {visibleSaved.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-navy/15 bg-white px-4 py-6 text-sm text-muted">
            Nenhuma proposta salva no Drive ainda.
          </p>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {visibleSaved.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-navy/10 bg-white px-4 py-3"
              >
                <Link
                  href={`/propostas/salva/${encodeURIComponent(item.id)}`}
                  className="block hover:border-brass/40"
                >
                  <p className="text-sm font-semibold text-navy">
                    {item.number} Rev.{item.revision}
                  </p>
                  <p className="mt-1 text-sm text-navy/65">
                    {item.clientName || "Cliente sem nome"}
                  </p>
                  <p className="mt-2 text-[11px] font-semibold uppercase tracking-wide text-navy/45">
                    {item.status === "aprovada"
                      ? `Aprovada${item.osNumber ? ` · OS ${item.osNumber}` : ""}`
                      : "Aguardando aprovação do cliente"}
                  </p>
                </Link>
                <div className="mt-3">
                  <DeleteProposalButton
                    id={item.id}
                    number={item.number}
                    onDeleted={() =>
                      setHiddenIds((current) => [...current, item.id])
                    }
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar cliente ou CNPJ…"
          className="w-full max-w-xl flex-1 rounded-xl border border-navy/10 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brass"
        />
        <Link
          href="/propostas/avulsa"
          className="rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-brass hover:bg-navy-2"
        >
          + Nova proposta avulsa
        </Link>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-navy/15 bg-white px-4 py-14 text-center text-sm text-muted">
          Nenhum cliente encontrado. Use “Nova proposta avulsa” para um cliente sem cadastro.
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
          {filtered.map((client) => (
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
    </div>
  );
}
