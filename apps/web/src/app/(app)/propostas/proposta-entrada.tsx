"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { SavedProposalSummary } from "@/lib/proposta/drive-store";
import { listLocalSavedProposals } from "@/lib/proposta/local-saved";

export function PropostaEntrada({
  clientId,
  clientName,
  saved,
  editor,
}: {
  clientId: string;
  clientName: string;
  saved: SavedProposalSummary[];
  editor: ReactNode;
}) {
  const [localSaved, setLocalSaved] = useState<SavedProposalSummary[]>([]);

  useEffect(() => {
    setLocalSaved(
      listLocalSavedProposals()
        .filter((draft) => draft.clientId === clientId)
        .map((draft) => ({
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
  }, [clientId]);

  const existing = useMemo(() => {
    const byId = new Map<string, SavedProposalSummary>();
    for (const item of [...saved, ...localSaved]) {
      if (!byId.has(item.id)) byId.set(item.id, item);
    }
    return [...byId.values()].sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  }, [saved, localSaved]);

  if (existing.length === 0) return editor;

  const novaHref = `/propostas/${encodeURIComponent(clientId)}?nova=1`;

  return (
    <div className="space-y-4">
      <Link
        href={novaHref}
        className="block rounded-3xl border border-navy/10 bg-white px-5 py-4 hover:border-brass/40"
      >
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brass">
          Nova
        </p>
        <p className="mt-1 font-serif text-xl text-navy">Nova proposta</p>
        <p className="mt-1 text-sm text-navy/65">
          Começa uma proposta em branco para {clientName || "este cliente"}.
        </p>
      </Link>

      <section className="space-y-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brass">
            Já salvas
          </p>
          <h2 className="font-serif text-xl text-navy">Revisar uma proposta antiga</h2>
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          {existing.map((item) => (
            <Link
              key={item.id}
              href={`/propostas/salva/${encodeURIComponent(item.id)}`}
              className="rounded-2xl border border-navy/10 bg-white px-4 py-3 hover:border-brass/40"
            >
              <p className="text-sm font-semibold text-navy">
                {item.number} Rev.{item.revision}
              </p>
              <p className="mt-1 text-sm text-navy/65">
                {item.clientName || clientName || "Cliente sem nome"}
              </p>
              <p className="mt-2 text-[11px] font-semibold uppercase tracking-wide text-navy/45">
                {item.status === "aprovada"
                  ? `Aprovada${item.osNumber ? ` · OS ${item.osNumber}` : ""}`
                  : "Aguardando aprovação do cliente"}
              </p>
              <p className="mt-2 text-sm font-medium text-navy">Revisar esta proposta</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
