"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { StatusPill } from "@/components/ui";
import { campoOsStatusLabel, campoOsStatusTone } from "@/lib/campo-data/labels";

export type PropostaBoardItem = {
  id: string;
  number: string;
  status: string;
  clientName: string;
  startsAt: string;
};

export function PropostaBoard({ orders }: { orders: PropostaBoardItem[] }) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter((os) =>
      `${os.number} ${os.clientName} ${os.status}`.toLowerCase().includes(q),
    );
  }, [orders, query]);

  return (
    <div className="space-y-5">
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Buscar número da OS ou cliente…"
        className="w-full max-w-xl rounded-xl border border-navy/10 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brass"
      />

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-navy/15 bg-white px-4 py-14 text-center text-sm text-muted">
          Nenhuma OS encontrada.
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
          {filtered.map((os) => (
            <Link
              key={os.id}
              href={`/propostas/${encodeURIComponent(os.id)}`}
              className="group flex flex-col rounded-3xl border border-navy/10 bg-white p-5 shadow-[0_10px_28px_rgba(12,31,51,0.04)] transition hover:-translate-y-0.5 hover:border-brass/40"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brass">
                    Ordem
                  </p>
                  <h3 className="mt-1 font-serif text-2xl text-navy">
                    GS {os.number}
                  </h3>
                </div>
                <StatusPill
                  label={campoOsStatusLabel(os.status)}
                  tone={campoOsStatusTone(os.status)}
                />
              </div>
              <p className="mt-4 line-clamp-2 text-sm leading-6 text-navy/70">
                {os.clientName || "Cliente não informado"}
              </p>
              <div className="mt-5 flex items-center justify-between border-t border-navy/8 pt-3 text-[11px] font-medium uppercase tracking-wide text-navy/45">
                <span>
                  {os.startsAt
                    ? new Date(os.startsAt).toLocaleDateString("pt-BR")
                    : "Sem data"}
                </span>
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
