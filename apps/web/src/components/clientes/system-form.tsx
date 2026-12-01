"use client";

import { useState } from "react";
import { ProductField } from "./product-field";
import {
  countedRolesForKind,
  emptyInstrument,
  instrumentRoleLabel,
  rolesForKind,
  showsPresetHeader,
  type ClientAssemblyKind,
  type ClientInstrument,
  type ClientInstrumentRole,
  type ClientSystemDraft,
} from "@/lib/campo-data/client-systems";

const inputClass =
  "mt-1 w-full rounded-xl border border-navy/15 bg-white px-3 py-2 text-navy outline-none focus:border-brass";
const labelClass = "text-[11px] uppercase tracking-wide text-navy/45";
const sectionClass = "text-sm font-semibold text-navy";
const helperClass = "text-sm text-navy/55";

const KIND_OPTIONS: { value: ClientAssemblyKind; label: string }[] = [
  { value: "preset", label: "Preset" },
  { value: "transmitter", label: "Transmissor" },
  { value: "presetAndTransmitter", label: "Preset e transmissor" },
  { value: "pt100", label: "PT100" },
  { value: "densimeter", label: "Densímetro" },
  { value: "mesh", label: "Malha" },
];

const COUNT_LABEL: Record<ClientInstrumentRole, string> = {
  meter: "Quantidade de medidor",
  pt100: "Quantidade de PT100",
  densimeter: "Quantidade de densímetro",
  transmitter: "Transmissor",
  mesh: "Malha",
};

function Field({
  label,
  value,
  onChange,
  required,
  helper,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  helper?: string;
  placeholder?: string;
}) {
  return (
    <label className="block text-sm">
      <span className={labelClass}>{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass}
        required={required}
        placeholder={placeholder}
      />
      {helper ? <span className="mt-1 block text-xs text-navy/45">{helper}</span> : null}
    </label>
  );
}

function CountField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block text-sm">
      <span className={labelClass}>{label}</span>
      <input
        type="number"
        min={0}
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
        className={inputClass}
      />
    </label>
  );
}

function InstrumentCard({
  item,
  title,
  onChange,
  onRemove,
}: {
  item: ClientInstrument;
  title: string;
  onChange: (patch: Partial<ClientInstrument>) => void;
  onRemove?: () => void;
}) {
  const isMeshOnly = item.role === "mesh";
  const isPt100 = item.role === "pt100";
  return (
    <div className="rounded-2xl border border-navy/10 bg-paper/60 p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold text-navy">{title}</p>
        {onRemove ? (
          <button
            type="button"
            onClick={onRemove}
            className="text-xs font-medium text-red-700/80 hover:text-red-700"
          >
            Remover
          </button>
        ) : null}
      </div>
      {!isMeshOnly ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="Tag" value={item.tag} onChange={(v) => onChange({ tag: v })} />
          <Field
            label="Número de série"
            value={item.serialNumber}
            onChange={(v) => onChange({ serialNumber: v })}
          />
          <Field
            label="Fabricante"
            value={item.manufacturer}
            onChange={(v) => onChange({ manufacturer: v })}
          />
          <Field label="Modelo" value={item.model} onChange={(v) => onChange({ model: v })} />
          <Field
            label="Tipo"
            value={item.equipmentType}
            placeholder={instrumentRoleLabel(item.role)}
            helper={`Se vazio, usa ${instrumentRoleLabel(item.role)}.`}
            onChange={(v) => onChange({ equipmentType: v })}
          />
          <Field
            label="Princípio de funcionamento"
            value={item.workingPrinciple}
            onChange={(v) => onChange({ workingPrinciple: v })}
          />
          {item.role === "meter" ? (
            <ProductField
              value={item.product}
              onChange={(v) => onChange({ product: v })}
            />
          ) : null}
        </div>
      ) : (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field
            label="Tag da malha"
            value={item.tag}
            onChange={(v) => onChange({ tag: v })}
          />
          <Field
            label="Número de série da malha"
            value={item.serialNumber}
            onChange={(v) => onChange({ serialNumber: v })}
          />
          <Field
            label="Fabricante da malha"
            value={item.manufacturer}
            onChange={(v) => onChange({ manufacturer: v })}
          />
          <Field label="Modelo da malha" value={item.model} onChange={(v) => onChange({ model: v })} />
          <Field
            label="Tipo"
            value={item.equipmentType}
            placeholder="Malha de temperatura"
            helper="Se vazio, usa Malha de temperatura."
            onChange={(v) => onChange({ equipmentType: v })}
          />
          <Field
            label="Princípio de funcionamento"
            value={item.workingPrinciple}
            onChange={(v) => onChange({ workingPrinciple: v })}
          />
        </div>
      )}
      {isPt100 ? (
        <div className="mt-4 space-y-3 border-t border-navy/10 pt-3">
          <p className="text-sm font-semibold text-navy/80">Malha deste PT100</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Tag da malha"
              value={item.meshTag}
              onChange={(v) => onChange({ meshTag: v })}
            />
            <Field
              label="Número de série da malha"
              value={item.meshSerialNumber}
              onChange={(v) => onChange({ meshSerialNumber: v })}
            />
            <Field
              label="Fabricante da malha"
              value={item.meshManufacturer}
              onChange={(v) => onChange({ meshManufacturer: v })}
            />
            <Field
              label="Modelo da malha"
              value={item.meshModel}
              onChange={(v) => onChange({ meshModel: v })}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function SystemForm({
  title,
  initial,
  submitLabel,
  pending,
  error,
  onSubmit,
  onCancel,
}: {
  title: string;
  initial: ClientSystemDraft;
  submitLabel: string;
  pending: boolean;
  error: string | null;
  onSubmit: (draft: ClientSystemDraft) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<ClientSystemDraft>(initial);

  function set<K extends keyof ClientSystemDraft>(
    key: K,
    value: ClientSystemDraft[K],
  ) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  function patchInstrument(id: string, patch: Partial<ClientInstrument>) {
    setDraft((prev) => ({
      ...prev,
      instruments: prev.instruments.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    }));
  }

  function removeInstrument(id: string) {
    setDraft((prev) => ({
      ...prev,
      instruments: prev.instruments.filter((item) => item.id !== id),
    }));
  }

  function addInstrument(role: ClientInstrumentRole) {
    setDraft((prev) => ({
      ...prev,
      instruments: [...prev.instruments, emptyInstrument(role)],
    }));
  }

  function setRoleCount(role: ClientInstrumentRole, target: number) {
    setDraft((prev) => {
      const others = prev.instruments.filter((item) => item.role !== role);
      const list = prev.instruments.filter((item) => item.role === role);
      const next =
        target >= list.length
          ? [
              ...list,
              ...Array.from({ length: target - list.length }, () =>
                emptyInstrument(role),
              ),
            ]
          : list.slice(0, target);
      return { ...prev, instruments: [...others, ...next] };
    });
  }

  const roles = rolesForKind(draft.kind);
  const counted = countedRolesForKind(draft.kind);
  const hiddenCount = draft.instruments.filter(
    (item) => !roles.includes(item.role),
  ).length;
  const minPt100 = draft.kind === "pt100" ? 1 : 0;
  const minDensimeter = draft.kind === "densimeter" ? 1 : 0;

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(draft);
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="font-serif text-lg text-navy">{title}</h3>
          <p className={`${helperClass} mt-1`}>
            Primeiro os dados do sistema. Depois escolha o tipo: preset,
            transmissor, os dois, PT100, densímetro ou malha.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="shrink-0 text-xs font-medium text-navy/45 hover:text-navy"
        >
          Fechar
        </button>
      </div>

      <section className="space-y-3">
        <p className={sectionClass}>Dados do sistema</p>
        <div className="grid gap-3 md:grid-cols-2">
          <Field
            label="Tipo de sistema"
            value={draft.systemType}
            onChange={(v) => set("systemType", v)}
            required
            helper="Ex.: SISTEMA DE CARREGAMENTO, SISTEMA DE DESCARREGAMENTO, Telemetria. Na calibração, tipos iguais aparecem juntos."
          />
          <Field
            label="Local da instalação"
            value={draft.installLocation}
            onChange={(v) => set("installLocation", v)}
          />
          <Field
            label="Tag do sistema"
            value={draft.tag}
            onChange={(v) => set("tag", v)}
          />
        </div>
      </section>

      <section className="space-y-3">
        <p className={sectionClass}>Tipo de equipamento</p>
        <p className={helperClass}>
          Em Coriolis costuma haver preset e/ou transmissor; PT100 e densímetro
          entram quando o sistema tiver.
        </p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo de equipamento">
          {KIND_OPTIONS.map((option) => {
            const selected = draft.kind === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={selected}
                onClick={() => set("kind", option.value)}
                className={
                  selected
                    ? "rounded-full border border-navy bg-navy px-4 py-2 text-sm font-semibold text-paper"
                    : "rounded-full border border-navy/15 bg-white px-4 py-2 text-sm font-medium text-navy hover:border-brass/50"
                }
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </section>

      {showsPresetHeader(draft.kind) && draft.kind !== "transmitter" ? (
        <section className="space-y-3">
          <p className={sectionClass}>Preset</p>
          <div className="grid gap-3 md:grid-cols-2">
            <Field
              label="Fabricante"
              value={draft.manufacturer}
              onChange={(v) => set("manufacturer", v)}
            />
            <Field label="Modelo" value={draft.model} onChange={(v) => set("model", v)} />
            <Field
              label="Número de série"
              value={draft.serialNumber}
              onChange={(v) => set("serialNumber", v)}
            />
            <Field
              label="Tag do preset"
              value={draft.assemblyTag}
              onChange={(v) => set("assemblyTag", v)}
            />
          </div>
        </section>
      ) : null}

      {counted.length > 0 ? (
        <section className="space-y-3">
          <p className={sectionClass}>Quantidade de instrumentos no sistema</p>
          <div className="grid gap-3 md:grid-cols-3">
            {counted.map((role) => {
              const count = draft.instruments.filter((item) => item.role === role).length;
              const min =
                role === "pt100" ? minPt100 : role === "densimeter" ? minDensimeter : 0;
              return (
                <CountField
                  key={role}
                  label={COUNT_LABEL[role]}
                  value={count}
                  onChange={(value) => setRoleCount(role, Math.max(min, value))}
                />
              );
            })}
          </div>
        </section>
      ) : null}

      <section className="space-y-3">
        <p className={sectionClass}>Cadastro de cada instrumento</p>
        <p className={helperClass}>
          {draft.kind === "mesh"
            ? "Informe a malha deste sistema."
            : "Abre um bloco para cada item. Em PT100 a malha correspondente já vem junto."}
        </p>
        {roles.map((role) => {
          const list = draft.instruments.filter((item) => item.role === role);
          const isCounted = counted.includes(role);
          return (
            <div key={role} className="space-y-3">
              {list.length === 0 ? (
                <p className="text-xs text-navy/45">
                  Nenhum {instrumentRoleLabel(role).toLowerCase()} cadastrado.
                </p>
              ) : null}
              {list.map((item, index) => (
                <InstrumentCard
                  key={item.id}
                  item={item}
                  title={`${instrumentRoleLabel(role)} ${index + 1}`}
                  onChange={(patch) => patchInstrument(item.id, patch)}
                  onRemove={
                    isCounted ? undefined : () => removeInstrument(item.id)
                  }
                />
              ))}
              {!isCounted ? (
                <button
                  type="button"
                  onClick={() => addInstrument(role)}
                  className="rounded-xl border border-navy/15 bg-white px-3 py-2 text-xs font-semibold text-navy hover:border-brass/40"
                >
                  + {instrumentRoleLabel(role)}
                </button>
              ) : null}
            </div>
          );
        })}
        {hiddenCount > 0 ? (
          <p className="text-xs text-navy/50">
            {hiddenCount} instrumento(s) de outro tipo de conjunto ficam
            guardados, sem aparecer aqui.
          </p>
        ) : null}
      </section>

      <div className="flex flex-wrap items-center gap-3 border-t border-navy/10 pt-4">
        <button
          type="submit"
          disabled={pending}
          className="rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-paper disabled:opacity-60"
        >
          {pending ? "Salvando…" : submitLabel}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-navy/15 bg-white px-4 py-2.5 text-sm font-medium text-navy"
        >
          Cancelar
        </button>
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
      </div>
    </form>
  );
}
