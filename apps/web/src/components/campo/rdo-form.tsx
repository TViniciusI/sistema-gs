"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  saveTechRdoAction,
  type SaveTechRdoState,
} from "@/app/(app)/campo/actions";
import { Field, SelectField } from "@/components/ui";

const initial: SaveTechRdoState = {};

export function RdoForm({
  osId,
  osNumber,
  rdoId,
  defaultDate,
  defaultClockIn,
  defaultLunchStart,
  defaultLunchEnd,
  defaultClockOut,
  defaultDescription,
  defaultNotes,
  defaultResponsible,
  defaultSigned,
  responsibleOptions,
}: {
  osId: string;
  osNumber: string;
  rdoId?: string;
  defaultDate: string;
  defaultClockIn?: string;
  defaultLunchStart?: string;
  defaultLunchEnd?: string;
  defaultClockOut?: string;
  defaultDescription?: string;
  defaultNotes?: string;
  defaultResponsible: string;
  defaultSigned?: boolean;
  responsibleOptions: string[];
}) {
  const [state, action, pending] = useActionState(saveTechRdoAction, initial);
  const options =
    responsibleOptions.length > 0
      ? responsibleOptions
      : defaultResponsible
        ? [defaultResponsible]
        : [];

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="osId" value={osId} />
      {rdoId ? <input type="hidden" name="rdoId" value={rdoId} /> : null}

      <div className="rounded-3xl border border-navy/10 bg-white p-5 md:p-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brass">
          Relatório de serviço · OS GS {osNumber}
        </p>
        <h2 className="mt-1 font-serif text-2xl text-navy">
          {rdoId ? "Editar RDO" : "Novo RDO"}
        </h2>
        <p className="mt-2 text-sm text-navy/55">
          Mesmos campos do app: data, horários, descrição e assinatura do
          responsável.
        </p>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <Field
            label="Data"
            name="date"
            type="date"
            required
            defaultValue={defaultDate}
          />
          {options.length > 0 ? (
            <SelectField
              label="Responsável (assinatura)"
              name="responsibleName"
              required
              defaultValue={defaultResponsible || options[0]}
              options={options.map((name) => ({ value: name, label: name }))}
            />
          ) : (
            <Field
              label="Responsável (assinatura)"
              name="responsibleName"
              required
              defaultValue={defaultResponsible}
            />
          )}
          <Field
            label="Entrada"
            name="clockIn"
            type="time"
            defaultValue={defaultClockIn || ""}
          />
          <Field
            label="Saída"
            name="clockOut"
            type="time"
            defaultValue={defaultClockOut || ""}
          />
          <Field
            label="Início almoço"
            name="lunchStart"
            type="time"
            defaultValue={defaultLunchStart || ""}
          />
          <Field
            label="Fim almoço"
            name="lunchEnd"
            type="time"
            defaultValue={defaultLunchEnd || ""}
          />
        </div>

        <label className="mt-4 block">
          <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-muted">
            Descrição do serviço
          </span>
          <textarea
            name="description"
            required
            rows={7}
            defaultValue={defaultDescription || ""}
            className="w-full rounded-sm border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-brass"
            placeholder="O que foi feito no dia…"
          />
        </label>

        <label className="mt-4 block">
          <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-muted">
            Observações
          </span>
          <textarea
            name="notes"
            rows={3}
            defaultValue={defaultNotes || ""}
            className="w-full rounded-sm border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-brass"
          />
        </label>

        <label className="mt-4 flex items-center gap-2 text-sm text-navy">
          <input
            type="checkbox"
            name="signed"
            value="1"
            defaultChecked={defaultSigned ?? true}
            className="h-4 w-4 rounded border-navy/30"
          />
          Assinado eletronicamente pelo responsável
        </label>

        {state.error ? (
          <p className="mt-4 rounded-xl border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger">
            {state.error}
          </p>
        ) : null}

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={pending}
            className="inline-flex rounded-xl bg-brass px-5 py-2.5 text-sm font-semibold text-navy hover:bg-brass-2 disabled:opacity-50"
          >
            {pending ? "Salvando…" : "Salvar RDO"}
          </button>
          <Link
            href={`/campo/os/${osId}`}
            className="inline-flex rounded-xl border border-navy/15 bg-white px-5 py-2.5 text-sm font-medium text-navy hover:bg-paper"
          >
            Cancelar
          </Link>
        </div>
      </div>
    </form>
  );
}
