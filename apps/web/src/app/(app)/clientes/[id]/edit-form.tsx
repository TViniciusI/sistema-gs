"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { ClientNameSuggestions } from "@/components/clientes/client-create-form";
import {
  SuggestInput,
  uniqueSuggestions,
} from "@/components/ui/suggest-input";
import { updateClienteAction } from "../actions";

export function ClientEditForm({
  clientId,
  defaults,
  suggestions,
}: {
  clientId: string;
  defaults: {
    name: string;
    requester: string;
    city: string;
    state: string;
    baseName: string;
    baseCargo: string;
    baseEmail: string;
    basePhone: string;
    sites: string;
  };
  suggestions?: ClientNameSuggestions;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [values, setValues] = useState(defaults);

  function set(key: keyof typeof values, value: string) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  const requesterOptions = uniqueSuggestions(suggestions?.requesters ?? []);
  const baseNameOptions = uniqueSuggestions(suggestions?.baseNames ?? []);
  const cargoOptions = uniqueSuggestions(suggestions?.cargos ?? []);

  const fields = [
    ["name", "Razão / nome", "md:col-span-2", null as string[] | null],
    ["requester", "Solicitante", "", requesterOptions],
    ["city", "Cidade", "", null],
    ["state", "UF", "", null],
    ["baseName", "Responsável base", "", baseNameOptions],
    ["baseCargo", "Cargo", "", cargoOptions],
    ["baseEmail", "E-mail", "", null],
    ["basePhone", "Telefone", "", null],
    ["sites", "Sites (separados por |)", "md:col-span-2", null],
  ] as const;

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        setOk(false);
        startTransition(async () => {
          const result = await updateClienteAction({
            clientId,
            ...values,
          });
          if (!result.ok) {
            setError(result.error || "Falha ao salvar.");
            return;
          }
          setOk(true);
          router.refresh();
        });
      }}
    >
      <div className="grid gap-3 md:grid-cols-2">
        {fields.map(([key, label, span, options]) => (
          <label key={key} className={`block text-sm ${span}`}>
            <span className="text-[11px] uppercase tracking-wide text-navy/45">
              {label}
            </span>
            {options && options.length > 0 ? (
              <SuggestInput
                value={values[key]}
                onChange={(e) => set(key, e.target.value)}
                suggestions={options}
                listId={`client-edit-${key}`}
                className="mt-1 w-full rounded-xl border border-navy/15 bg-white px-3 py-2 text-navy outline-none focus:border-brass"
                placeholder="Digite ou escolha uma opção já usada"
              />
            ) : (
              <input
                value={values[key]}
                onChange={(e) => set(key, e.target.value)}
                className="mt-1 w-full rounded-xl border border-navy/15 bg-white px-3 py-2 text-navy outline-none focus:border-brass"
              />
            )}
          </label>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-xl bg-brass px-4 py-2.5 text-sm font-semibold text-navy disabled:opacity-60"
        >
          {pending ? "Salvando…" : "Salvar cadastro"}
        </button>
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        {ok ? <p className="text-sm text-ok">Salvo na planilha.</p> : null}
      </div>
    </form>
  );
}
