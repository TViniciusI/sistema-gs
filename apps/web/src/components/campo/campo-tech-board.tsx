"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { StatusPill } from "@/components/ui";
import {
  campoOsStatusLabel,
  campoOsStatusTone,
} from "@/lib/campo-data/labels";
import type { TechOsLite } from "@/lib/campo-data";
import { canFillRdoStatus } from "@/lib/campo-data/tech-area";

type Filter = "minhas" | "abertas" | "todas";

export function CampoTechBoard({
  orders,
  profileName,
}: {
  orders: TechOsLite[];
  profileName: string;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("abertas");

  const profileKey = profileName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/\s+/)[0];

  const openCount = orders.filter((os) => canFillRdoStatus(os.status)).length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((os) => {
      if (filter === "abertas" && !canFillRdoStatus(os.status)) return false;
      if (filter === "minhas" && profileKey) {
        const blob = `${os.technicianName}`.normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase();
        if (!blob.includes(profileKey)) return false;
      }
      if (!q) return true;
      const hay =
        `${os.number} ${os.clientName} ${os.technicianName} ${os.site} ${os.service}`.toLowerCase();
      return hay.includes(q);
    });
  }, [orders, query, filter, profileKey]);

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-navy/10 bg-white px-4 py-4 shadow-[0_8px_24px_rgba(12,31,51,0.04)]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-navy/45">
            OS na área
          </p>
          <p className="mt-2 font-serif text-3xl text-navy">{orders.length}</p>
        </div>
        <div className="rounded-2xl border border-navy/10 bg-white px-4 py-4 shadow-[0_8px_24px_rgba(12,31,51,0.04)]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-navy/45">
            Podem receber RDO
          </p>
          <p className="mt-2 font-serif text-3xl text-navy">{openCount}</p>
        </div>
        <div className="rounded-2xl border border-navy/10 bg-white px-4 py-4 shadow-[0_8px_24px_rgba(12,31,51,0.04)]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-navy/45">
            Exibidas
          </p>
          <p className="mt-2 font-serif text-3xl text-navy">{filtered.length}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex rounded-xl border border-navy/10 bg-white p-1">
          {(
            [
              ["abertas", "Abertas"],
              ["minhas", "Minhas"],
              ["todas", "Todas"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className={[
                "rounded-lg px-3.5 py-2 text-sm font-medium transition",
                filter === value
                  ? "bg-navy text-brass"
                  : "text-navy/65 hover:text-navy",
              ].join(" ")}
            >
              {label}
            </button>
          ))}
        </div>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar número, cliente, local ou técnico…"
          className="min-w-[220px] flex-1 rounded-xl border border-navy/10 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brass"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-navy/15 bg-white px-4 py-14 text-center text-sm text-muted">
          Nenhuma OS neste filtro. Se a ordem ainda não foi enviada ao técnico,
          peça ao escritório para despachar a OS.
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
          {filtered.map((os) => {
            const canFill = canFillRdoStatus(os.status);
            return (
              <article
                key={os.id}
                className="group flex flex-col rounded-3xl border border-navy/10 bg-white p-5 shadow-[0_10px_28px_rgba(12,31,51,0.04)] transition hover:-translate-y-0.5 hover:border-brass/40"
              >
                <Link href={`/campo/os/${os.id}`} className="min-w-0 flex-1">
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
                  <p className="mt-1 truncate text-xs text-navy/45">
                    {[os.site, os.service].filter(Boolean).join(" · ") ||
                      os.technicianName ||
                      "Sem local"}
                  </p>
                  <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-navy/8 pt-3 text-[11px] font-medium uppercase tracking-wide text-navy/45">
                    <span>
                      {os.startsAt
                        ? new Date(os.startsAt).toLocaleDateString("pt-BR")
                        : "Sem data"}
                    </span>
                    <span>·</span>
                    <span>{os.rdoCount} RDO</span>
                  </div>
                </Link>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link
                    href={`/campo/os/${os.id}`}
                    className="inline-flex rounded-xl bg-navy px-3.5 py-2 text-sm font-semibold text-brass hover:bg-navy-2"
                  >
                    Abrir OS
                  </Link>
                  {canFill ? (
                    <Link
                      href={`/campo/os/${os.id}/rdo`}
                      className="inline-flex rounded-xl bg-brass px-3.5 py-2 text-sm font-semibold text-navy hover:bg-brass-2"
                    >
                      Preencher RDO
                    </Link>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
