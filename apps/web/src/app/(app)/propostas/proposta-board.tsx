"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { formatCnpj } from "@gs/shared";

export type PropostaBoardItem = {
  id: string;
  name: string;
  cnpj: string;
  place: string;
};

export function PropostaBoard({ clients }: { clients: PropostaBoardItem[] }) {
  const [query, setQuery] = useState("");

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
