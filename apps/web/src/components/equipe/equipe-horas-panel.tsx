"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatWorkedHours } from "@/lib/campo-data/work-hours";
import { payrollPeriodIso } from "@/lib/campo-data/work-schedule";

export type HorasTechChip = {
  name: string;
  email: string;
  login: string;
};

export type HorasRow = {
  osId: string;
  osNumber: string;
  client: string;
  date: string;
  clockIn: string;
  clockOut: string;
  lunchLabel: string;
  minutes: number;
  responsible: string;
};

function formatDatePt(raw: string) {
  const d = new Date(raw);
  if (!Number.isNaN(d.getTime())) {
    return d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  }
  return raw || "—";
}

function formatDateBr(iso: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return iso;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function EquipeHorasPanel({
  technicians,
  selectedName,
  from,
  to,
  rows,
}: {
  technicians: HorasTechChip[];
  selectedName: string | null;
  from: string;
  to: string;
  rows: HorasRow[];
}) {
  const router = useRouter();
  const [fromValue, setFromValue] = useState(from);
  const [toValue, setToValue] = useState(to);

  const totalMinutes = rows.reduce((sum, r) => sum + r.minutes, 0);
  const days = new Set(rows.map((r) => r.date).filter(Boolean)).size;
  const osCount = new Set(rows.map((r) => r.osId)).size;
  const avg = days > 0 ? Math.round(totalMinutes / days) : 0;

  const techQ = selectedName
    ? `&tech=${encodeURIComponent(selectedName)}`
    : "";

  function applyRange(nextFrom: string, nextTo: string) {
    let a = nextFrom;
    let b = nextTo;
    if (a && b && a > b) {
      const tmp = a;
      a = b;
      b = tmp;
    }
    setFromValue(a);
    setToValue(b);
    const qs = new URLSearchParams({ tab: "horas" });
    if (a) qs.set("from", a);
    if (b) qs.set("to", b);
    if (selectedName) qs.set("tech", selectedName);
    router.push(`/equipe?${qs.toString()}`);
  }

  function usePayrollPeriod() {
    const period = payrollPeriodIso(new Date());
    applyRange(period.from, period.to);
  }

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-navy/10 bg-white p-5 md:p-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brass">
          Banco de horas
        </p>
        <h2 className="mt-1 font-serif text-xl text-navy">
          Técnicos de campo
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-navy/60">
          Só quem faz campo (papel técnico/ambos, ativo e aprovado). Soma dos
          RDOs: entrada − almoço − saída — mesma regra do GS Campo. Escolha as
          datas no calendário para consultar o período.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {technicians.map((user) => {
            const active =
              selectedName &&
              user.name.toLowerCase() === selectedName.toLowerCase();
            return (
              <Link
                key={user.email || user.login}
                href={`/equipe?tab=horas&from=${fromValue}&to=${toValue}&tech=${encodeURIComponent(user.name)}`}
                className={[
                  "rounded-xl px-3 py-2 text-sm font-medium transition",
                  active
                    ? "bg-navy text-paper"
                    : "border border-navy/15 bg-paper text-navy hover:border-brass/40",
                ].join(" ")}
              >
                {user.name}
              </Link>
            );
          })}
          {technicians.length === 0 ? (
            <p className="text-sm text-muted">
              Nenhum técnico de campo ativo/aprovado.
            </p>
          ) : null}
        </div>
      </section>

      {selectedName ? (
        <>
          <div className="rounded-3xl border border-navy/10 bg-white p-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brass">
                  Período
                </p>
                <h3 className="mt-1 font-serif text-2xl text-navy">
                  {selectedName}
                </h3>
                <p className="mt-1 text-sm text-navy/55">
                  {formatDateBr(fromValue)} → {formatDateBr(toValue)}
                </p>
              </div>
              <button
                type="button"
                onClick={usePayrollPeriod}
                className="rounded-xl border border-navy/15 bg-paper px-3 py-2 text-sm font-medium text-navy hover:border-brass/40"
              >
                Período folha (24→23)
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-end gap-3">
              <label className="text-sm">
                <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-navy/50">
                  De
                </span>
                <input
                  type="date"
                  value={fromValue}
                  onChange={(e) => setFromValue(e.target.value)}
                  className="rounded-xl border border-navy/10 bg-white px-3 py-2 text-navy outline-none focus:border-brass"
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-navy/50">
                  Até
                </span>
                <input
                  type="date"
                  value={toValue}
                  onChange={(e) => setToValue(e.target.value)}
                  className="rounded-xl border border-navy/10 bg-white px-3 py-2 text-navy outline-none focus:border-brass"
                />
              </label>
              <button
                type="button"
                onClick={() => applyRange(fromValue, toValue)}
                className="rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-brass hover:bg-navy-2"
              >
                Consultar período
              </button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Total no período", value: formatWorkedHours(totalMinutes) },
              { label: "Dias com RDO", value: String(days) },
              { label: "OS", value: String(osCount) },
              {
                label: "Média / dia",
                value: formatWorkedHours(avg),
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-2xl border border-navy/10 bg-white px-4 py-4 shadow-[0_8px_24px_rgba(12,31,51,0.04)]"
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-navy/45">
                  {kpi.label}
                </p>
                <p className="mt-2 font-serif text-3xl text-navy">{kpi.value}</p>
              </div>
            ))}
          </div>

          {rows.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-navy/15 bg-white px-4 py-14 text-center text-sm text-muted">
              Nenhum RDO com ponto neste período para {selectedName}.
            </div>
          ) : (
            <div className="space-y-3">
              {rows.map((row) => (
                <article
                  key={`${row.osId}-${row.date}-${row.clockIn}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-navy/10 bg-white px-4 py-3.5 shadow-[0_6px_20px_rgba(12,31,51,0.04)]"
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brass">
                      {formatDatePt(row.date)}
                    </p>
                    <Link
                      href={`/os/${row.osId}/rdo`}
                      className="mt-1 block font-serif text-lg text-navy hover:underline"
                    >
                      GS {row.osNumber}
                    </Link>
                    <p className="mt-0.5 text-sm text-navy/55">
                      {row.client}
                      {row.responsible ? ` · ${row.responsible}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-sm">
                    <span className="rounded-lg bg-paper px-2.5 py-1.5 text-navy/70">
                      {row.clockIn} → {row.clockOut}
                    </span>
                    {row.lunchLabel ? (
                      <span className="rounded-lg bg-paper px-2.5 py-1.5 text-navy/50">
                        {row.lunchLabel}
                      </span>
                    ) : null}
                    <span className="rounded-xl bg-navy px-3 py-1.5 font-semibold text-brass">
                      {formatWorkedHours(row.minutes)}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}

          <p className="text-xs text-navy/45">
            Para definir a carga (horas/dia e % extra) abra o funcionário → Carga
            horária
            {techQ ? "." : "."}
          </p>
        </>
      ) : null}
    </div>
  );
}
