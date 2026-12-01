"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { updateClienteSystemAction } from "@/app/(app)/clientes/actions";
import type { ClientSystemDraft } from "@/lib/campo-data/client-systems";
import { SystemForm } from "./system-form";

export function EditSystemButton({
  clientId,
  initial,
  label,
}: {
  clientId: string;
  initial: ClientSystemDraft;
  label: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <button
        type="button"
        title={`Editar ${label}`}
        aria-label={`Editar ${label}`}
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        className="rounded-md p-2 text-navy/40 hover:bg-navy/5 hover:text-navy"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden
        >
          <path d="M4 20h4L19 9a2.1 2.1 0 0 0-4-4L4 16v4z" />
          <path d="M13.5 6.5l4 4" />
        </svg>
      </button>
      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Editar ${label}`}
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-navy/40 p-4 md:p-8"
        >
          <div className="w-full max-w-4xl rounded-3xl bg-white p-5 shadow-2xl md:p-6">
            <SystemForm
              title={`Editar ${label}`}
              initial={initial}
              submitLabel="Salvar alterações"
              pending={pending}
              error={error}
              onCancel={() => setOpen(false)}
              onSubmit={(system) => {
                setError(null);
                startTransition(async () => {
                  const result = await updateClienteSystemAction({
                    clientId,
                    system,
                  });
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
        </div>
      ) : null}
    </>
  );
}
