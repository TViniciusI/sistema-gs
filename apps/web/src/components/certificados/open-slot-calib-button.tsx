"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createOrOpenCalibFromSlotAction } from "@/app/(app)/os/[id]/certificados/actions";

export function OpenSlotCalibButton({
  osId,
  slotId,
  label = "Preencher calibração",
  className,
}: {
  osId: string;
  slotId: string;
  label?: string;
  className?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setError(null);
    setBusy(true);
    try {
      const result = await createOrOpenCalibFromSlotAction({ osId, slotId });
      if (!result.ok || !result.jobId) {
        setError(result.error || "Não abriu a calibração.");
        return;
      }
      router.push(`/calibracao/${encodeURIComponent(result.jobId)}`);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Falha ao abrir a calibração.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        disabled={busy}
        onClick={() => void run()}
        className={
          className ||
          "rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-brass hover:bg-navy-2 disabled:opacity-60"
        }
      >
        {busy ? "Abrindo…" : label}
      </button>
      {error ? <p className="max-w-sm text-xs text-danger">{error}</p> : null}
    </div>
  );
}
