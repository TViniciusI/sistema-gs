"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { OsMailForm } from "@/components/os/os-mail-form";
import { PrintToolbar } from "@/components/os/print-toolbar";
import { RdoServiceReport } from "@/components/os/rdo-service-report";
import type { CampoOsDriveFile } from "@/lib/campo-data/os-drive-ui";
import { findDriveRdoForDate } from "@/lib/campo-data/os-drive-ui";

type RdoRow = {
  id: string;
  date: string;
  clockIn: string;
  lunchStart: string;
  lunchEnd: string;
  clockOut: string;
  description: string;
  notes: string;
  responsibleName: string;
  signedAt: string;
  clientSignedName: string;
  clientSignedAt: string;
  signed: boolean;
};

type RdoMeta = {
  client: string;
  cnpj: string;
  site: string;
  service: string;
  systemType: string;
  technicianCargo: string;
  baseName: string;
  baseCargo: string;
  baseEmail: string;
  basePhone: string;
  technicianFuncoes: Record<string, string>;
  technicianCargos: Record<string, string>;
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

export function RdoPrintBoard({
  osId,
  osNumber,
  clientName,
  technicianName,
  meta,
  rdos,
  initialSelectedIds,
  driveFiles,
  folderUrl,
  defaultMailTo,
  fillHref,
}: {
  osId: string;
  osNumber: string;
  clientName: string;
  technicianName: string;
  meta: RdoMeta;
  rdos: RdoRow[];
  initialSelectedIds: string[];
  driveFiles: CampoOsDriveFile[];
  folderUrl?: string;
  defaultMailTo?: string;
  fillHref: string;
}) {
  const [selected, setSelected] = useState<Set<string>>(() => {
    const seed =
      initialSelectedIds.length > 0
        ? initialSelectedIds
        : rdos[0]
          ? [rdos[0].id]
          : [];
    return new Set(seed.filter((id) => rdos.some((r) => r.id === id)));
  });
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
          : `RDO ${label}: disponível no sistema /os/${osId}/rdo?rdo=${encodeURIComponent(rdo.id)}`,
      );
      lines.push("");
    }
    lines.push("GS Soluções Técnicas");
    return lines.filter((line, i, arr) => !(line === "" && arr[i - 1] === "")).join("\n");
  }, [selectedList, osNumber, clientName, folderUrl, driveFiles, osId]);

  if (rdos.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-navy/15 bg-white px-4 py-12 text-center text-sm text-muted">
        Ainda não há RDO nesta OS.{" "}
        <Link href={fillHref} className="font-semibold text-navy underline">
          Preencher agora
        </Link>
        .
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <div className="no-print rounded-3xl border border-navy/10 bg-white p-4 md:p-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brass">
          Selecionar RDOs
        </p>
        <p className="mt-1 text-sm text-navy/55">
          Marque quais dias imprimir ou enviar por e-mail. Só os marcados entram
          na impressão.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {rdos.map((rdo, index) => {
            const on = selected.has(rdo.id);
            return (
              <button
                key={rdo.id}
                type="button"
                onClick={() => toggle(rdo.id)}
                className={[
                  "rounded-xl px-3 py-2 text-sm font-medium transition",
                  on
                    ? "bg-navy text-paper"
                    : "border border-navy/15 bg-white text-navy hover:border-brass/40",
                ].join(" ")}
              >
                {on ? "✓ " : ""}
                Dia {index + 1}
                {rdo.date ? ` · ${formatRdoDate(rdo.date)}` : ""}
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={selectedList.length === 0}
            onClick={() => setShowMail((v) => !v)}
            className="rounded-xl border border-navy/15 bg-paper px-4 py-2.5 text-sm font-semibold text-navy hover:border-brass/40 disabled:opacity-50"
          >
            {showMail ? "Ocultar e-mail" : "Enviar por e-mail"}
          </button>
          <Link
            href={fillHref}
            className="rounded-xl border border-navy/15 bg-white px-4 py-2.5 text-sm font-medium text-navy hover:bg-paper"
          >
            Preencher / editar RDO
          </Link>
        </div>
      </div>

      {showMail ? (
        <div className="no-print rounded-3xl border border-navy/10 bg-white p-5">
          <h3 className="font-serif text-xl text-navy">Enviar por e-mail</h3>
          <p className="mt-1 mb-4 text-sm text-navy/55">
            Inclui os {selectedList.length} RDO(s) marcados.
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

      <PrintToolbar
        title={
          selectedList.length === 1
            ? `Relatório de Serviço · OS ${osNumber}`
            : `RDOs selecionados (${selectedList.length}) · OS ${osNumber}`
        }
        extra={
          selectedList.length === 1
            ? (() => {
                const pdf = findDriveRdoForDate(
                  driveFiles,
                  selectedList[0].date,
                );
                return pdf ? (
                  <a
                    href={pdf.url}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-xl border border-navy/15 bg-paper px-4 py-2.5 text-sm font-semibold text-navy hover:border-brass/40"
                  >
                    PDF oficial do dia ↗
                  </a>
                ) : null;
              })()
            : null
        }
      />

      {selectedList.length === 0 ? (
        <p className="no-print rounded-2xl border border-dashed border-navy/15 bg-white px-4 py-12 text-center text-sm text-muted">
          Marque ao menos um RDO para visualizar e imprimir.
        </p>
      ) : (
        <div className="space-y-8 print:space-y-0">
          <div className="print:hidden space-y-8">
            {selectedList.map((entry) => (
              <RdoServiceReport
                key={`screen-${entry.id}`}
                osNumber={osNumber}
                technicianName={technicianName}
                meta={meta}
                entry={entry}
              />
            ))}
          </div>
          <div className="hidden print:block">
            {selectedList.map((entry) => (
              <div key={`print-${entry.id}`} className="rdo-print-page">
                <RdoServiceReport
                  osNumber={osNumber}
                  technicianName={technicianName}
                  meta={meta}
                  entry={entry}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
