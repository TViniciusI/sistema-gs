"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { addClienteSystemAction } from "@/app/(app)/clientes/actions";
import {
  instrumentsForEditing,
  type ClientSystemDraft,
} from "@/lib/campo-data/client-systems";
import { SystemForm } from "./system-form";

function blankDraft(): ClientSystemDraft {
  const base = {
    id: `web-sys-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    systemType: "",
    installLocation: "",
    tag: "",
    kind: "preset" as const,
    manufacturer: "",
    model: "",
    serialNumber: "",
    assemblyTag: "",
  };
  return {
    ...base,
    instruments: instrumentsForEditing(
      { ...base, meterCount: 1, pt100Count: 0, densimeterCount: 0 },
      [],
    ),
  };
}

export function AddSystemForm({ clientId }: { clientId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [initial, setInitial] = useState<ClientSystemDraft | null>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (!open || !initial) {
    return (
      <button
        type="button"
        onClick={() => {
          setInitial(blankDraft());
          setError(null);
          setOpen(true);
        }}
        className="rounded-xl border border-navy/15 bg-white px-4 py-2.5 text-sm font-semibold text-navy hover:border-brass/40"
      >
        + Adicionar sistema
      </button>
    );
  }

  return (
    <div className="rounded-3xl border border-navy/10 bg-white p-5 md:p-6">
      <SystemForm
        title="Novo sistema"
        initial={initial}
        submitLabel="Salvar sistema"
        pending={pending}
        error={error}
        onCancel={() => setOpen(false)}
        onSubmit={(system) => {
          setError(null);
          startTransition(async () => {
            const result = await addClienteSystemAction({ clientId, system });
            if (!result.ok) {
              setError(result.error ?? "Não foi possível salvar.");
              return;
            }
            setOpen(false);
            router.refresh();
          });
        }}
      />
    </div>
  );
}
