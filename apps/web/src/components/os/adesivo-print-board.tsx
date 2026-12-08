"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  LABEL_SIZE_PRESETS,
  labelsShareMeter,
  relatedForMeter,
  type LabelCertItem,
  type LabelSize,
} from "@/lib/adesivo/label";
import { kindLabel } from "@/lib/campo-data/kind-labels";
import { AdesivoLabelSheet } from "./adesivo-label-sheet";

export function AdesivoPrintBoard({
  osId,
  osNumber,
  items,
}: {
  osId: string;
  osNumber: string;
  items: LabelCertItem[];
}) {
  const ready = useMemo(
    () =>
      items.filter(
        (item) =>
          item.serialNumber.trim() ||
          item.equipmentTag.trim() ||
          item.certificateNumber.trim(),
      ),
    [items],
  );
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(ready.map((item) => item.slotId)),
  );
  const [size, setSize] = useState<LabelSize>(LABEL_SIZE_PRESETS[0]);
  const [combineMeter, setCombineMeter] = useState(true);
  const [dateMode, setDateMode] = useState<"own" | "override">("own");
  const [dateOverride, setDateOverride] = useState("");
  const [showPreview, setShowPreview] = useState(false);

  const selectedItems = useMemo(
    () => ready.filter((item) => selected.has(item.slotId)),
    [ready, selected],
  );

  const canCombine = labelsShareMeter(selectedItems);

  const groups = useMemo(() => {
    if (!selectedItems.length) return [] as LabelCertItem[][];
    if (combineMeter && canCombine) {
      const seen = new Set<string>();
      const out: LabelCertItem[][] = [];
      for (const item of selectedItems) {
        const related = relatedForMeter(item, selectedItems).filter((r) =>
          selected.has(r.slotId),
        );
        const key = related.map((r) => r.slotId).sort().join("|");
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(related.length ? related : [item]);
      }
      return out;
    }
    return selectedItems.map((item) => [item]);
  }, [selectedItems, combineMeter, canCombine, selected]);

  const toggle = (slotId: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(slotId)) next.delete(slotId);
      else next.add(slotId);
      return next;
    });
  };

  const print = () => {
    setShowPreview(true);
    requestAnimationFrame(() => {
      setTimeout(() => window.print(), 120);
    });
  };

  if (!ready.length) {
    return (
      <p className="rounded-3xl border border-dashed border-navy/15 bg-white px-4 py-12 text-center text-sm text-muted">
        Nenhum certificado com TAG/N/S ou número para gerar adesivo nesta OS.
        Preencha no GS Campo e volte aqui.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <style>{`@media print { @page { size: ${size.widthMm}mm ${size.heightMm}mm; margin: 0; } body { margin: 0; } }`}</style>
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/os/${osId}/certificados`}
            className="rounded-xl border border-navy/15 bg-white px-4 py-2.5 text-sm font-medium text-navy hover:bg-paper"
          >
            ← Certificados
          </Link>
          <Link
            href={`/os/${osId}`}
            className="rounded-xl border border-navy/15 bg-white px-4 py-2.5 text-sm font-medium text-navy hover:bg-paper"
          >
            OS GS {osNumber}
          </Link>
        </div>
        <button
          type="button"
          disabled={!groups.length}
          onClick={print}
          className="rounded-xl bg-brass px-4 py-2.5 text-sm font-semibold text-navy hover:bg-brass-2 disabled:opacity-50"
        >
          Imprimir adesivos · {groups.length}
        </button>
      </div>

      <section className="no-print rounded-3xl border border-navy/10 bg-white p-5 shadow-[0_8px_24px_rgba(12,31,51,0.04)]">
        <h2 className="font-serif text-xl text-navy">Quais adesivos</h2>
        <p className="mt-1 text-sm text-navy/55">
          Mesmo layout do app (40×60 mm por padrão, logo P&B + QR).
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-lg border border-navy/15 px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-navy"
            onClick={() => setSelected(new Set(ready.map((i) => i.slotId)))}
          >
            Todos
          </button>
          <button
            type="button"
            className="rounded-lg border border-navy/15 px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-navy"
            onClick={() => setSelected(new Set())}
          >
            Nenhum
          </button>
        </div>
        <div className="mt-4 space-y-2">
          {ready.map((item) => {
            const checked = selected.has(item.slotId);
            return (
              <label
                key={item.slotId}
                className={[
                  "flex cursor-pointer items-start gap-3 rounded-2xl border px-3.5 py-3",
                  checked
                    ? "border-brass/50 bg-paper/80"
                    : "border-navy/10 bg-white",
                ].join(" ")}
              >
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={checked}
                  onChange={() => toggle(item.slotId)}
                />
                <span className="min-w-0">
                  <span className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-brass">
                    {kindLabel(item.kind)}
                  </span>
                  <span className="mt-0.5 block font-semibold text-navy">
                    {item.certificateNumber || "Sem número"}
                  </span>
                  <span className="mt-0.5 block text-xs text-navy/55">
                    {[
                      item.equipmentTag && `TAG ${item.equipmentTag}`,
                      item.serialNumber && `N/S ${item.serialNumber}`,
                      item.labelDate || item.calibrationDate
                        ? `Data ${item.labelDate || item.calibrationDate}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </section>

      <section className="no-print grid gap-4 rounded-3xl border border-navy/10 bg-white p-5 lg:grid-cols-2">
        <div>
          <h2 className="font-serif text-xl text-navy">Tamanho</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {LABEL_SIZE_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setSize(preset)}
                className={[
                  "rounded-xl px-3.5 py-2 text-sm font-medium",
                  size.label === preset.label
                    ? "bg-navy text-brass"
                    : "border border-navy/10 text-navy/70 hover:text-navy",
                ].join(" ")}
              >
                {preset.label}
              </button>
            ))}
          </div>
          {canCombine ? (
            <div className="mt-4 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-navy/45">
                Mesmo medidor
              </p>
              <label className="flex items-center gap-2 text-sm text-navy">
                <input
                  type="radio"
                  checked={combineMeter}
                  onChange={() => setCombineMeter(true)}
                />
                Tudo na mesma etiqueta
              </label>
              <label className="flex items-center gap-2 text-sm text-navy">
                <input
                  type="radio"
                  checked={!combineMeter}
                  onChange={() => setCombineMeter(false)}
                />
                Uma etiqueta por certificado
              </label>
            </div>
          ) : null}
        </div>
        <div>
          <h2 className="font-serif text-xl text-navy">Data no adesivo</h2>
          <div className="mt-3 space-y-2">
            <label className="flex items-center gap-2 text-sm text-navy">
              <input
                type="radio"
                checked={dateMode === "own"}
                onChange={() => setDateMode("own")}
              />
              Usar data de cada item / certificado
            </label>
            <label className="flex items-center gap-2 text-sm text-navy">
              <input
                type="radio"
                checked={dateMode === "override"}
                onChange={() => setDateMode("override")}
              />
              Uma data para todos
            </label>
            {dateMode === "override" ? (
              <input
                type="date"
                className="mt-2 w-full rounded-xl border border-navy/10 px-3 py-2 text-sm"
                value={
                  /^\d{2}\/\d{2}\/\d{4}$/.test(dateOverride)
                    ? dateOverride.split("/").reverse().join("-")
                    : dateOverride.includes("-")
                      ? dateOverride.slice(0, 10)
                      : ""
                }
                onChange={(e) => {
                  const iso = e.target.value;
                  if (!iso) {
                    setDateOverride("");
                    return;
                  }
                  const [y, m, d] = iso.split("-");
                  setDateOverride(`${d}/${m}/${y}`);
                }}
              />
            ) : null}
          </div>
          <button
            type="button"
            className="mt-4 rounded-xl border border-navy/15 px-3.5 py-2 text-sm font-medium text-navy hover:border-brass/40"
            onClick={() => setShowPreview((v) => !v)}
          >
            {showPreview ? "Ocultar prévia" : "Mostrar prévia"}
          </button>
        </div>
      </section>

      {groups.length ? (
        <div
          className={[
            "overflow-x-auto rounded-3xl border border-navy/10 bg-[#e8e6e1] p-4 print:border-0 print:bg-white print:p-0",
            showPreview ? "" : "hidden print:block",
          ].join(" ")}
        >
          <AdesivoLabelSheet
            groups={groups}
            size={size}
            dateOverride={dateMode === "override" ? dateOverride : ""}
          />
        </div>
      ) : null}
    </div>
  );
}
