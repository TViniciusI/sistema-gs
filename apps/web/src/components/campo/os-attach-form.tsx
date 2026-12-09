"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { uploadOsAttachmentAction } from "@/app/(app)/campo/upload-actions";

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Falha ao ler o arquivo."));
    reader.onload = () => {
      const result = String(reader.result || "");
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.readAsDataURL(file);
  });
}

export function OsAttachForm({ osId }: { osId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [folder, setFolder] = useState<"Anexos" | "Fotos">("Anexos");
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  return (
    <form
      className="rounded-3xl border border-navy/10 bg-white p-5"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const fileInput = form.elements.namedItem("file") as HTMLInputElement;
        const file = fileInput?.files?.[0];
        if (!file) {
          setError("Escolha um arquivo.");
          return;
        }
        if (file.size > 12 * 1024 * 1024) {
          setError("Arquivo acima de 12 MB.");
          return;
        }
        setError(null);
        setOk(null);
        startTransition(async () => {
          try {
            const data = await fileToBase64(file);
            const result = await uploadOsAttachmentAction({
              osId,
              name: file.name,
              mime: file.type || undefined,
              data,
              folder,
            });
            if (!result.ok) {
              setError(result.error || "Falha ao anexar.");
              return;
            }
            setOk(
              result.folderUrl
                ? "Arquivo salvo na pasta da OS no Drive."
                : "Arquivo anexado.",
            );
            form.reset();
            router.refresh();
          } catch (err) {
            setError(
              err instanceof Error ? err.message : "Falha ao ler o arquivo.",
            );
          }
        });
      }}
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brass">
        Anexar arquivos
      </p>
      <p className="mt-1 text-sm text-navy/55">
        PDF, planilha ou foto — grava na pasta da OS no Google Drive (igual ao
        app).
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        {(
          [
            ["Anexos", "Anexos"],
            ["Fotos", "Fotos"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            disabled={pending}
            onClick={() => setFolder(value)}
            className={[
              "rounded-full border px-3 py-1.5 text-sm font-medium transition",
              folder === value
                ? "border-brass bg-navy text-brass"
                : "border-navy/15 bg-white text-navy hover:border-brass/40",
            ].join(" ")}
          >
            {label}
          </button>
        ))}
      </div>

      <input
        name="file"
        type="file"
        accept="image/*,.pdf,.xlsx,.xls,.doc,.docx,.csv,.zip"
        className="mt-4 block w-full text-sm text-navy file:mr-3 file:rounded-lg file:border-0 file:bg-navy file:px-3 file:py-2 file:text-sm file:font-semibold file:text-brass"
      />

      <button
        type="submit"
        disabled={pending}
        className="mt-4 rounded-xl bg-brass px-4 py-2.5 text-sm font-semibold text-navy hover:bg-brass-2 disabled:opacity-60"
      >
        {pending ? "Enviando…" : "Anexar arquivo"}
      </button>
      {error ? <p className="mt-2 text-sm text-danger">{error}</p> : null}
      {ok ? <p className="mt-2 text-sm text-ok">{ok}</p> : null}
    </form>
  );
}
