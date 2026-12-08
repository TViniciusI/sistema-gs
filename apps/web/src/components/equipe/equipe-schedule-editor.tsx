"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { updateEquipeUser } from "@/app/(app)/equipe/actions";
import {
  SCHEDULE_WEEKDAY_LABELS,
  decodeWorkSchedules,
  encodeWorkSchedules,
  schedulePeriodSummary,
  type WorkDayRule,
  type WorkSchedulePeriod,
} from "@/lib/campo-data/work-schedule";

function newPeriod(today: string): WorkSchedulePeriod {
  const hours = 8;
  const overtimePercent = 50;
  return {
    id: String(Date.now()),
    start: today,
    end: null,
    hoursPerDay: hours,
    overtimePercent,
    weekdays: Array.from({ length: 7 }, () => ({ hours, overtimePercent })),
    label: "",
  };
}

function todayIso() {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
  }).format(new Date());
}

export function EquipeScheduleEditor({
  email,
  login,
  name,
  jornada,
  canEdit,
}: {
  email: string;
  login: string;
  name: string;
  jornada: string;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);
  const [periods, setPeriods] = useState<WorkSchedulePeriod[]>(() =>
    decodeWorkSchedules(jornada),
  );
  const [editing, setEditing] = useState<WorkSchedulePeriod | null>(null);
  const [fillHours, setFillHours] = useState("8");
  const [fillPercent, setFillPercent] = useState("50");

  const sorted = useMemo(
    () => [...periods].sort((a, b) => a.start.localeCompare(b.start)),
    [periods],
  );

  function saveAll(next: WorkSchedulePeriod[]) {
    if (!canEdit) return;
    setError(null);
    setOkMsg(null);
    startTransition(async () => {
      const result = await updateEquipeUser({
        email,
        login,
        jornada: encodeWorkSchedules(next),
      });
      if (!result.ok) {
        setError(result.error || "Falha ao gravar carga horária.");
        return;
      }
      setPeriods(next);
      setOkMsg("Carga horária salva.");
      router.refresh();
    });
  }

  function applyFillToEditing() {
    if (!editing) return;
    const hours = Number(String(fillHours).replace(",", "."));
    const overtimePercent = Number(String(fillPercent).replace(",", "."));
    if (!Number.isFinite(hours) || hours < 0 || hours > 24) {
      setError("Horas: use 0 a 24.");
      return;
    }
    if (
      !Number.isFinite(overtimePercent) ||
      overtimePercent < 0 ||
      overtimePercent > 200
    ) {
      setError("% extra: use 0 a 200.");
      return;
    }
    setError(null);
    const weekdays: WorkDayRule[] = Array.from({ length: 7 }, () => ({
      hours,
      overtimePercent,
    }));
    setEditing({
      ...editing,
      hoursPerDay: hours,
      overtimePercent,
      weekdays,
    });
  }

  function commitEditing() {
    if (!editing) return;
    for (let i = 0; i < 7; i += 1) {
      const day = editing.weekdays[i];
      if (day.hours < 0 || day.hours > 24) {
        setError(`${SCHEDULE_WEEKDAY_LABELS[i]}: horas de 0 a 24.`);
        return;
      }
      if (day.overtimePercent < 0 || day.overtimePercent > 200) {
        setError(`${SCHEDULE_WEEKDAY_LABELS[i]}: % extra de 0 a 200.`);
        return;
      }
    }
    if (!editing.start) {
      setError("Informe a data de início.");
      return;
    }
    const next = [
      ...periods.filter((p) => p.id !== editing.id),
      editing,
    ].sort((a, b) => a.start.localeCompare(b.start));
    setEditing(null);
    saveAll(next);
  }

  function removePeriod(id: string) {
    if (!window.confirm("Remover este período de carga horária?")) return;
    saveAll(periods.filter((p) => p.id !== id));
  }

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-navy/10 bg-white p-5 md:p-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brass">
          Carga horária
        </p>
        <h2 className="mt-1 font-serif text-2xl text-navy">
          {name || login || email}
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-navy/60">
          Mesma escala do GS Campo: horas/dia e % de extra em cada dia da
          semana. Extra nas horas de campo usa este cadastro.
        </p>
        {canEdit ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              setEditing(newPeriod(todayIso()));
              setFillHours("8");
              setFillPercent("50");
            }}
            className="mt-4 rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-brass hover:bg-navy-2 disabled:opacity-60"
          >
            + Nova carga horária
          </button>
        ) : (
          <p className="mt-3 text-sm text-navy/50">Somente leitura.</p>
        )}
      </section>

      {sorted.length === 0 && !editing ? (
        <div className="rounded-3xl border border-dashed border-navy/15 bg-white px-4 py-12 text-center text-sm text-muted">
          Nenhuma carga cadastrada. Sem escala, o cálculo usa 8h / 50% extra.
        </div>
      ) : (
        <div className="space-y-3">
          {sorted.map((period) => (
            <article
              key={period.id}
              className="rounded-2xl border border-navy/10 bg-white px-4 py-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brass">
                    {period.label || "Escala"}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-navy">
                    {period.start}
                    {period.end ? ` → ${period.end}` : " → vigente"}
                  </p>
                  <p className="mt-2 text-xs leading-5 text-navy/55">
                    {schedulePeriodSummary(period)}
                  </p>
                </div>
                {canEdit ? (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => {
                        setEditing({ ...period, weekdays: [...period.weekdays] });
                        setFillHours(String(period.hoursPerDay));
                        setFillPercent(String(period.overtimePercent));
                      }}
                      className="rounded-lg border border-navy/15 px-3 py-1.5 text-xs font-semibold text-navy hover:border-brass/40"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => removePeriod(period.id)}
                      className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      Remover
                    </button>
                  </div>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}

      {editing ? (
        <section className="rounded-3xl border border-brass/40 bg-white p-5 shadow-[0_10px_28px_rgba(12,31,51,0.06)]">
          <h3 className="font-serif text-xl text-navy">
            {periods.some((p) => p.id === editing.id)
              ? "Editar carga"
              : "Nova carga horária"}
          </h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-sm">
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-navy/50">
                Nome da escala
              </span>
              <input
                value={editing.label}
                onChange={(e) =>
                  setEditing({ ...editing, label: e.target.value })
                }
                placeholder="Ex.: 6x1, plantão"
                className="w-full rounded-xl border border-navy/10 px-3 py-2"
              />
            </label>
            <div />
            <label className="text-sm">
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-navy/50">
                Início
              </span>
              <input
                type="date"
                value={editing.start}
                onChange={(e) =>
                  setEditing({ ...editing, start: e.target.value })
                }
                className="w-full rounded-xl border border-navy/10 px-3 py-2"
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-navy/50">
                Fim (opcional)
              </span>
              <input
                type="date"
                value={editing.end || ""}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    end: e.target.value || null,
                  })
                }
                className="w-full rounded-xl border border-navy/10 px-3 py-2"
              />
            </label>
          </div>

          <div className="mt-4 rounded-2xl border border-navy/10 bg-paper/60 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-navy/50">
              Preencher todos os dias
            </p>
            <div className="mt-2 flex flex-wrap items-end gap-2">
              <label className="text-sm">
                <span className="mb-1 block text-xs text-navy/50">Horas</span>
                <input
                  value={fillHours}
                  onChange={(e) => setFillHours(e.target.value)}
                  className="w-24 rounded-lg border border-navy/10 px-2 py-1.5"
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-xs text-navy/50">% extra</span>
                <input
                  value={fillPercent}
                  onChange={(e) => setFillPercent(e.target.value)}
                  className="w-24 rounded-lg border border-navy/10 px-2 py-1.5"
                />
              </label>
              <button
                type="button"
                onClick={applyFillToEditing}
                className="rounded-lg bg-navy px-3 py-2 text-xs font-semibold text-brass"
              >
                Aplicar nos 7 dias
              </button>
            </div>
          </div>

          <div className="mt-4 space-y-2">
            {SCHEDULE_WEEKDAY_LABELS.map((label, index) => (
              <div
                key={label}
                className="grid grid-cols-[1fr_auto_auto] items-center gap-2 rounded-xl border border-navy/8 px-3 py-2"
              >
                <span className="text-sm font-medium text-navy">{label}</span>
                <label className="flex items-center gap-1 text-xs text-navy/55">
                  h
                  <input
                    type="number"
                    min={0}
                    max={24}
                    step={0.5}
                    value={editing.weekdays[index]?.hours ?? 8}
                    onChange={(e) => {
                      const weekdays = editing.weekdays.map((day, i) =>
                        i === index
                          ? { ...day, hours: Number(e.target.value) || 0 }
                          : day,
                      );
                      setEditing({ ...editing, weekdays });
                    }}
                    className="w-16 rounded-lg border border-navy/10 px-2 py-1"
                  />
                </label>
                <label className="flex items-center gap-1 text-xs text-navy/55">
                  %
                  <input
                    type="number"
                    min={0}
                    max={200}
                    step={1}
                    value={editing.weekdays[index]?.overtimePercent ?? 50}
                    onChange={(e) => {
                      const weekdays = editing.weekdays.map((day, i) =>
                        i === index
                          ? {
                              ...day,
                              overtimePercent: Number(e.target.value) || 0,
                            }
                          : day,
                      );
                      setEditing({ ...editing, weekdays });
                    }}
                    className="w-16 rounded-lg border border-navy/10 px-2 py-1"
                  />
                </label>
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={commitEditing}
              className="rounded-xl bg-brass px-4 py-2.5 text-sm font-semibold text-navy hover:bg-brass-2 disabled:opacity-60"
            >
              Salvar período
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => setEditing(null)}
              className="rounded-xl border border-navy/15 px-4 py-2.5 text-sm font-medium text-navy"
            >
              Cancelar
            </button>
          </div>
        </section>
      ) : null}

      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {okMsg ? <p className="text-sm text-emerald-700">{okMsg}</p> : null}
    </div>
  );
}
