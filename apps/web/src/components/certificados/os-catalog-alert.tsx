"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { fixOsCatalogSlots } from "@/app/(app)/os/[id]/certificados/actions";
import { kindLabel } from "@/lib/campo-data/kind-labels";

export type CatalogAlertItem = {
  slotId: string;
  certificateNumber: string;
  kind: string;
  hasCalibration: boolean;
  product: string;
  oldLabel: string;
  newLabel: string;
  action: "relink" | "remove" | "none";
  summary: string;
};

const ACTION_LABEL: Record<CatalogAlertItem["action"], string> = {
  relink: "Atualizar",
  remove: "Remover",
  none: "Conferir",
};

export function OsCatalogAlert({
  osId,
  items,
  canFix,
}: {
  osId: string;
  items: CatalogAlertItem[];
  canFix: boolean;
}) {
  const router = useRouter();
  const actionable = useMemo(
    () => items.filter((item) => item.action !== "none"),
    [items],
  );
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(actionable.map((item) => item.slotId)),
  );
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  if (items.length === 0) return null;

  const withCalibration = items.filter((item) => item.hasCalibration).length;
  const chosen = actionable.filter((item) => selected.has(item.slotId));

  const toggle = (slotId: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(slotId)) next.delete(slotId);
      else next.add(slotId);
      return next;
    });

  const run = () => {
    if (chosen.length === 0) return;
    const relinks = chosen.filter((item) => item.action === "relink");
    const removes = chosen.filter((item) => item.action === "remove");
    const lines = [
      relinks.length
        ? `Atualizar para o cadastro atual: ${relinks.map((i) => i.certificateNumber).join(", ")}`
        : "",
      removes.length
        ? `Remover da OS (sem calibração): ${removes.map((i) => i.certificateNumber).join(", ")}`
        : "",
      "Certificados já emitidos destes itens precisam ser emitidos de novo.",
    ].filter(Boolean);
    if (!window.confirm(lines.join("\n\n"))) return;
    setMessage(null);
    startTransition(async () => {
      const result = await fixOsCatalogSlots({
        osId,
        slotIds: chosen.map((item) => item.slotId),
      });
      if (!result.ok) {
        setMessage({ ok: false, text: result.error || "Falha ao corrigir." });
        return;
      }
      const parts = [
        result.relinked?.length
          ? `${result.relinked.length} atualizado(s)`
          : "",
        result.removed?.length ? `${result.removed.length} removido(s)` : "",
      ].filter(Boolean);
      setMessage({ ok: true, text: `OS corrigida: ${parts.join(" · ")}.` });
      router.refresh();
    });
  };

  return (
    <section
      data-testid="os-catalog-alert"
      className="rounded-3xl border border-warn/40 bg-warn/5 p-5 md:p-6"
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-warn">
        Cadastro antigo nesta OS
      </p>
      <h2 className="mt-1 font-serif text-xl text-navy">
        {items.length} certificado(s) apontam para instrumentos que não existem
        mais no cadastro do cliente
      </h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-navy/65">
        O sistema foi recadastrado (TAG, N/S, local e preset novos) e a OS
        continuou com os itens antigos — por isso o mesmo medidor aparece mais
        de uma vez.
        {withCalibration
          ? ` ${withCalibration} deles já têm calibração feita com os dados antigos: o certificado sairia com TAG/N/S do cadastro velho.`
          : ""}
      </p>

      <div className="mt-4 overflow-x-auto rounded-2xl border border-navy/10 bg-white">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-paper/80 text-[11px] uppercase tracking-wide text-navy/50">
            <tr>
              {canFix ? <th className="w-10 px-3 py-2" /> : null}
              <th className="px-3 py-2">Certificado</th>
              <th className="px-3 py-2">Cadastro antigo</th>
              <th className="px-3 py-2">Cadastro atual</th>
              <th className="px-3 py-2">O que fazer</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr
                key={item.slotId}
                data-testid="os-catalog-item"
                className="border-t border-navy/8 align-top"
              >
                {canFix ? (
                  <td className="px-3 py-2.5">
                    {item.action !== "none" ? (
                      <input
                        type="checkbox"
                        aria-label={`Corrigir ${item.certificateNumber}`}
                        checked={selected.has(item.slotId)}
                        onChange={() => toggle(item.slotId)}
                        className="h-4 w-4 accent-[#E0A83A]"
                      />
                    ) : null}
                  </td>
                ) : null}
                <td className="px-3 py-2.5">
                  <p className="font-semibold text-navy">
                    {item.certificateNumber || "Sem número"}
                  </p>
                  <p className="text-xs text-navy/50">
                    {[kindLabel(item.kind), item.product]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {item.hasCalibration ? (
                    <span className="mt-1 inline-block rounded-full bg-ok/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ok">
                      Com calibração
                    </span>
                  ) : null}
                </td>
                <td className="px-3 py-2.5 text-navy/70">
                  {item.oldLabel || "—"}
                </td>
                <td className="px-3 py-2.5 font-medium text-navy">
                  {item.newLabel || "Sem equivalente"}
                </td>
                <td className="px-3 py-2.5">
                  <span
                    className={[
                      "inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                      item.action === "none"
                        ? "bg-navy/10 text-navy"
                        : item.action === "remove"
                          ? "bg-[#8A3B3B]/10 text-[#8A3B3B]"
                          : "bg-brass/20 text-navy",
                    ].join(" ")}
                  >
                    {ACTION_LABEL[item.action]}
                  </span>
                  <p className="mt-1 text-xs leading-5 text-navy/60">
                    {item.summary}
                  </p>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {canFix ? (
          <button
            type="button"
            onClick={run}
            disabled={pending || chosen.length === 0}
            className="rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-brass hover:bg-navy-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pending
              ? "Corrigindo…"
              : `Corrigir ${chosen.length} selecionado(s) pelo cadastro atual`}
          </button>
        ) : (
          <p className="text-sm text-navy/60">
            Peça a alguém do escritório (admin) para corrigir.
          </p>
        )}
        {message ? (
          <p
            role="status"
            className={[
              "text-sm font-medium",
              message.ok ? "text-ok" : "text-[#8A3B3B]",
            ].join(" ")}
          >
            {message.text}
          </p>
        ) : null}
      </div>
    </section>
  );
}
