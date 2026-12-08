/** Mesmo formato JSON da coluna `jornada` do GS Campo / app. */

export const SCHEDULE_WEEKDAY_LABELS = [
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
  "Domingo",
] as const;

export type WorkDayRule = {
  hours: number;
  overtimePercent: number;
};

export type WorkSchedulePeriod = {
  id: string;
  start: string; // YYYY-MM-DD
  end: string | null;
  hoursPerDay: number;
  overtimePercent: number;
  weekdays: WorkDayRule[];
  label: string;
};

function numOf(raw: unknown, fallback: number): number {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  const n = Number(String(raw ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : fallback;
}

function dayOnly(iso: string): string {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(String(iso || "").trim());
  return match ? match[1] : "";
}

function defaultWeekdays(hours: number, overtimePercent: number): WorkDayRule[] {
  return Array.from({ length: 7 }, () => ({ hours, overtimePercent }));
}

export function decodeWorkSchedules(raw: unknown): WorkSchedulePeriod[] {
  let data: unknown = raw;
  if (typeof raw === "string") {
    const text = raw.trim();
    if (!text) return [];
    try {
      data = JSON.parse(text);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(data)) return [];

  const out: WorkSchedulePeriod[] = [];
  for (const item of data) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const hoursPerDay = numOf(row.hoursPerDay ?? row.horasDia, 8);
    const overtimePercent = numOf(
      row.overtimePercent ?? row.extraPercent ?? row.percentExtra,
      50,
    );
    let weekdays = defaultWeekdays(hoursPerDay, overtimePercent);
    const rawDays = row.weekdays ?? row.dias ?? row.days;
    if (Array.isArray(rawDays) && rawDays.length > 0) {
      weekdays = rawDays.slice(0, 7).map((day) => {
        if (day && typeof day === "object") {
          const d = day as Record<string, unknown>;
          return {
            hours: numOf(d.hours ?? d.horas, hoursPerDay),
            overtimePercent: numOf(
              d.overtimePercent ?? d.extraPercent ?? d.percent,
              overtimePercent,
            ),
          };
        }
        if (typeof day === "number") {
          return { hours: day, overtimePercent };
        }
        return { hours: hoursPerDay, overtimePercent };
      });
      while (weekdays.length < 7) {
        weekdays.push({ hours: hoursPerDay, overtimePercent });
      }
    }
    const start =
      dayOnly(String(row.start ?? row.from ?? "")) ||
      new Date().toISOString().slice(0, 10);
    const endRaw = dayOnly(String(row.end ?? row.to ?? ""));
    out.push({
      id: String(row.id || Date.now()).trim() || String(Date.now()),
      start,
      end: endRaw || null,
      hoursPerDay,
      overtimePercent,
      weekdays,
      label: String(row.label ?? row.escala ?? "").trim(),
    });
  }
  return out.sort((a, b) => a.start.localeCompare(b.start));
}

export function encodeWorkSchedules(periods: WorkSchedulePeriod[]): string {
  return JSON.stringify(
    periods.map((p) => ({
      id: p.id,
      start: p.start,
      ...(p.end ? { end: p.end } : {}),
      hoursPerDay: p.hoursPerDay,
      overtimePercent: p.overtimePercent,
      weekdays: p.weekdays.map((d) => ({
        hours: d.hours,
        overtimePercent: d.overtimePercent,
      })),
      ...(p.label.trim() ? { label: p.label.trim() } : {}),
    })),
  );
}

export function schedulePeriodSummary(period: WorkSchedulePeriod): string {
  const parts = period.weekdays.map((rule, i) => {
    const short = SCHEDULE_WEEKDAY_LABELS[i].slice(0, 3);
    const h =
      rule.hours % 1 === 0 ? String(rule.hours) : String(rule.hours);
    const p =
      rule.overtimePercent % 1 === 0
        ? String(rule.overtimePercent)
        : String(rule.overtimePercent);
    return `${short} ${h}h/${p}%`;
  });
  return parts.join(" · ");
}

/** Período folha padrão do app: dia 24 → dia 23. */
export function payrollPeriodIso(day = new Date()): { from: string; to: string } {
  const y = day.getFullYear();
  const m = day.getMonth();
  const d = day.getDate();
  const startDay = 24;
  const closeDay = 23;
  const fromDate =
    d >= startDay ? new Date(y, m, startDay) : new Date(y, m - 1, startDay);
  const toDate = new Date(
    fromDate.getFullYear(),
    fromDate.getMonth() + 1,
    closeDay,
  );
  const iso = (value: Date) => {
    const yy = value.getFullYear();
    const mm = String(value.getMonth() + 1).padStart(2, "0");
    const dd = String(value.getDate()).padStart(2, "0");
    return `${yy}-${mm}-${dd}`;
  };
  return { from: iso(fromDate), to: iso(toDate) };
}
