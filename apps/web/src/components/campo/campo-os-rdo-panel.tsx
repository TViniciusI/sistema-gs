"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { OsMailForm } from "@/components/os/os-mail-form";
import type { CampoOsDriveFile } from "@/lib/campo-data/os-drive-ui";
import { findDriveRdoForDate } from "@/lib/campo-data/os-drive-ui";

type RdoRow = {
  id: string;
  date: string;
  clockIn: string;
  clockOut: string;
  responsibleName: string;
};

function formatRdoDate(raw: string) {
  const value = String(raw || "").trim();
  if (!value) return "";
  const t = Date.parse(value);
  if (!Number.isFinite(t)) return value;
  return new Date(t).toLocaleDateString("pt-BR", {
    timeZone: "America/Sao_Paulo",
  });
}

export function CampoOsRdoPanel({
  osId,
  osNumber,
  clientName,
  canFill,
  rdos,
  driveFiles,
  folderUrl,
  defaultMailTo,
}: {
  osId: string;
  osNumber: string;
  clientName: string;
  canFill: boolean;
  rdos: RdoRow[];
  driveFiles: CampoOsDriveFile[];
  folderUrl?: string;
  defaultMailTo?: string;
}) {
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(rdos.map((r) => r.id)),
  );
  const [showMail, setShowMail] = useState(false);

  const selectedList = useMemo(
    () => rdos.filter((r) => selected.has(r.id)),
    [rdos, selected],
  );

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function selectAll() {
    setSelected(new Set(rdos.map((r) => r.id)));
  }

  function selectNone() {
    setSelected(new Set());
  }

  const printHref =
    selectedList.length === 0
      ? null
      : `/os/${osId}/rdo?rdos=${encodeURIComponent(
          selectedList.map((r) => r.id).join(","),
        )}`;

  const mailBody = useMemo(() => {
    const lines = [
      `Documentos da OS GS ${osNumber} — ${clientName || ""}.`,
      "",
      folderUrl ? `Pasta da OS: ${folderUrl}` : "",
      "",
      "RDOs selecionados:",
    ];
    for (const rdo of selectedList) {
      const label = formatRdoDate(rdo.date) || rdo.id;
      const pdf = findDriveRdoForDate(driveFiles, rdo.date);
      lines.push(
        pdf
          ? `RDO ${label}: ${pdf.name}\n${pdf.url}`
          : `RDO ${label}: (sem PDF no Drive ainda — imprima pelo sistema)`,
      );
      lines.push(`/os/${osId}/rdo?rdo=${encodeURIComponent(rdo.id)}`);
      lines.push("");
    }
    lines.push("GS Soluções Técnicas");
    return lines.filter((line, i, arr) => !(line === "" && arr[i - 1] === "")).join("\n");
  }, [selectedList, osNumber, clientName, folderUrl, driveFiles, osId]);

  if (rdos.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-navy/15 bg-white px-4 py-10 text-center text-sm text-muted">
        Ainda não há relatório de serviço. Preencha o primeiro RDO.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={selectAll}
          className="rounded-lg border border-navy/15 px-3 py-1.5 text-xs font-medium text-navy hover:bg-paper"
        >
          Marcar todos
        </button>
        <button
          type="button"
          onClick={selectNone}
          className="rounded-lg border border-navy/15 px-3 py-1.5 text-xs font-medium text-navy hover:bg-paper"
        >
          Limpar
        </button>
        <span className="text-xs text-navy/45">
          {selectedList.length} de {rdos.length} selecionado(s)
        </span>
      </div>

      <ul className="divide-y divide-navy/8 rounded-3xl border border-navy/10 bg-white">
        {rdos.map((rdo, index) => {
          const checked = selected.has(rdo.id);
          const pdf = findDriveRdoForDate(driveFiles, rdo.date);
          return (
            <li
              key={rdo.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggle(rdo.id)}
                  className="mt-1 h-4 w-4 rounded border-navy/30"
                />
                <span>
                  <span className="block font-medium text-navy">
                    Dia {index + 1}
                    {rdo.date ? ` · ${formatRdoDate(rdo.date)}` : ""}
                  </span>
                  <span className="block text-sm text-navy/55">
                    {rdo.responsibleName || "Sem responsável"}
                    {rdo.clockIn || rdo.clockOut
                      ? ` · ${rdo.clockIn || "—"}–${rdo.clockOut || "—"}`
                      : ""}
                    {pdf ? " · PDF no Drive" : ""}
                  </span>
                </span>
              </label>
              <div className="flex flex-wrap gap-2">
                {canFill ? (
                  <Link
                    href={`/campo/os/${osId}/rdo?rdo=${encodeURIComponent(rdo.id)}`}
                    className="rounded-xl border border-navy/15 px-3 py-2 text-sm font-medium text-navy hover:bg-paper"
                  >
                    Editar
                  </Link>
                ) : null}
                <Link
                  href={`/os/${osId}/rdo?rdo=${encodeURIComponent(rdo.id)}`}
                  className="rounded-xl border border-navy/15 px-3 py-2 text-sm font-medium text-navy hover:bg-paper"
                >
                  Ver
                </Link>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="flex flex-wrap gap-2">
        {printHref ? (
          <Link
            href={printHref}
            className="rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-brass hover:bg-navy-2"
          >
            Imprimir selecionados ({selectedList.length})
          </Link>
        ) : (
          <span className="rounded-xl border border-navy/15 px-4 py-2.5 text-sm text-navy/45">
            Marque ao menos um RDO para imprimir
          </span>
        )}
        <button
          type="button"
          disabled={selectedList.length === 0}
          onClick={() => setShowMail(true)}
          className="rounded-xl bg-brass px-4 py-2.5 text-sm font-semibold text-navy hover:bg-brass-2 disabled:opacity-50"
        >
          Enviar por e-mail
        </button>
      </div>

      {showMail ? (
        <div className="rounded-3xl border border-navy/10 bg-white p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="font-serif text-xl text-navy">Enviar por e-mail</h3>
            <button
              type="button"
              onClick={() => setShowMail(false)}
              className="text-sm text-navy/55 hover:text-navy"
            >
              Fechar
            </button>
          </div>
          <p className="mb-4 text-sm text-navy/55">
            O corpo já lista os {selectedList.length} RDO(s) marcados (links do
            Drive quando existirem).
          </p>
          <OsMailForm
            key={selectedList.map((r) => r.id).join(",")}
            osId={osId}
            osNumber={osNumber}
            defaultTo={defaultMailTo}
            defaultBody={mailBody}
          />
        </div>
      ) : null}
    </div>
  );
}
