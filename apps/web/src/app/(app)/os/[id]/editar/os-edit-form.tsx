"use client";

import { useActionState } from "react";
import {
  SuggestInput,
  uniqueSuggestions,
} from "@/components/ui/suggest-input";
import {
  updateCampoOsHeader,
  type UpdateOsHeaderState,
} from "@/app/(app)/os/actions";

const initial: UpdateOsHeaderState = {};

export function OsEditForm({
  osId,
  defaults,
  suggestions,
}: {
  osId: string;
  defaults: Record<string, string>;
  suggestions?: {
    clients: string[];
    baseNames: string[];
    cargos: string[];
    technicians: string[];
  };
}) {
  const [state, action, pending] = useActionState(updateCampoOsHeader, initial);
  const clientOptions = uniqueSuggestions(suggestions?.clients ?? []);
  const baseNameOptions = uniqueSuggestions(suggestions?.baseNames ?? []);
  const cargoOptions = uniqueSuggestions(suggestions?.cargos ?? []);
  const techOptions = uniqueSuggestions(suggestions?.technicians ?? []);

  const fields: Array<{
    name: string;
    label: string;
    type?: string;
    options?: string[];
  }> = [
    { name: "client", label: "Cliente", options: clientOptions },
    { name: "cnpj", label: "CNPJ" },
    { name: "site", label: "Local" },
    { name: "systemType", label: "Sistema" },
    { name: "service", label: "Serviço" },
    { name: "startsAt", label: "Início", type: "date" },
    {
      name: "technicianName",
      label: "Técnicos (nomes)",
      options: techOptions,
    },
    { name: "technicianEmails", label: "E-mails dos técnicos" },
    { name: "baseName", label: "Responsável base", options: baseNameOptions },
    { name: "baseCargo", label: "Cargo base", options: cargoOptions },
    { name: "baseEmail", label: "E-mail base" },
    { name: "basePhone", label: "Telefone base" },
  ];

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="osId" value={osId} />
      {state.error ? (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((field) => (
          <label key={field.name} className="block text-sm">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-navy/45">
              {field.label}
            </span>
            {field.options && field.options.length > 0 ? (
              <SuggestInput
                name={field.name}
                type={field.type || "text"}
                defaultValue={defaults[field.name] || ""}
                suggestions={field.options}
                listId={`os-edit-${field.name}`}
                className="mt-1.5 w-full rounded-xl border border-navy/15 bg-white px-3 py-2.5 text-navy outline-none focus:border-brass"
              />
            ) : (
              <input
                name={field.name}
                type={field.type || "text"}
                defaultValue={defaults[field.name] || ""}
                className="mt-1.5 w-full rounded-xl border border-navy/15 bg-white px-3 py-2.5 text-navy outline-none focus:border-brass"
              />
            )}
          </label>
        ))}
      </div>
      <button
        type="submit"
        disabled={pending}
        className="rounded-xl bg-brass px-4 py-2.5 text-sm font-semibold text-navy hover:bg-brass-2 disabled:opacity-60"
      >
        {pending ? "Salvando…" : "Salvar alterações"}
      </button>
    </form>
  );
}
