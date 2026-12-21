"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { forgetSavedProposal } from "@/lib/proposta/local-saved";

export function DeleteProposalButton({
  id,
  number,
  onDeleted,
}: {
  id: string;
  number: string;
  onDeleted?: () => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      disabled={busy}
      className="rounded-lg border border-red-200 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-red-700 hover:bg-red-50 disabled:opacity-60"
      onClick={async (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (
          !window.confirm(
            `Apagar a proposta ${number}? Ela sai da lista e deixa de abrir para revisão.`,
          )
        ) {
          return;
        }
        setBusy(true);
        try {
          const res = await fetch("/api/propostas/drive", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id }),
          });
          const payload = (await res.json()) as { ok?: boolean; error?: string };
          if (!res.ok || !payload.ok) {
            window.alert(payload.error || "Não foi possível apagar a proposta.");
            return;
          }
          forgetSavedProposal(id);
          onDeleted?.();
          router.refresh();
        } catch (error) {
          window.alert(
            error instanceof Error
              ? error.message
              : "Não foi possível apagar a proposta.",
          );
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? "Apagando…" : "Apagar"}
    </button>
  );
}
