"use client";

import { useState } from "react";
import {
  emptyInstrument,
  instrumentRoleLabel,
  type ClientAssemblyKind,
  type ClientInstrument,
  type ClientInstrumentRole,
  type ClientSystemDraft,
} from "@/lib/campo-data/client-systems";
import { CLIENT_ASSEMBLY_KINDS } from "@/lib/campo-data/labels";

const inputClass =
  "mt-1 w-full rounded-xl border border-navy/15 bg-white px-3 py-2 text-navy outline-none focus:border-brass";
const labelClass = "text-[11px] uppercase tracking-wide text-navy/45";

function rolesFor(kind: ClientAssemblyKind): ClientInstrumentRole[] {
  switch (kind) {
    case "preset":
      return ["meter", "pt100", "densimeter"];
    case "presetAndTransmitter":
    case "transmitter":
      return ["transmitter", "meter", "pt100", "densimeter"];
    case "pt100":
      return ["pt100"];
    case "densimeter":
      return ["densimeter"];
    case "mesh":
      return ["mesh"];
  }
}

const ROLE_PLURAL: Record<ClientInstrumentRole, string> = {
  meter: "Medidores",
  pt100: "PT100 e malha",
  densimeter: "Densímetros",
  transmitter: "Transmissores",
  mesh: "Malha de temperatura",
};

function Field({
  label,
  value,
  onChange,
  required,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}) {
  return (
    <label className="block text-sm">
      <span className={labelClass}>{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass}
        required={required}
      />
    </label>
  );
}

function InstrumentCard({
  item,
  index,
  onChange,
  onRemove,
}: {
  item: ClientInstrument;
  index: number;
  onChange: (patch: Partial<ClientInstrument>) => void;
  onRemove: () => void;
}) {
  const showMesh = item.role === "pt100";
  return (
    <div className="rounded-2xl border border-navy/10 bg-paper/60 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-navy">
          {instrumentRoleLabel(item.role)} {index + 1}
          {item.tag ? ` · ${item.tag}` : ""}
        </p>
        <button
          type="button"
          onClick={onRemove}
          className="text-xs font-medium text-red-700/80 hover:text-red-700"
        >
          Remover
        </button>
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="TAG" value={item.tag} onChange={(v) => onChange({ tag: v })} />
        <Field
          label="N/S"
          value={item.serialNumber}
          onChange={(v) => onChange({ serialNumber: v })}
        />
        <Field
          label="Fabricante"
          value={item.manufacturer}
          onChange={(v) => onChange({ manufacturer: v })}
        />
        <Field
          label="Modelo"
          value={item.model}
          onChange={(v) => onChange({ model: v })}
        />
        <Field
          label="Tipo"
          value={item.equipmentType}
          onChange={(v) => onChange({ equipmentType: v })}
        />
        <Field
          label="Princípio de funcionamento"
          value={item.workingPrinciple}
          onChange={(v) => onChange({ workingPrinciple: v })}
        />
        {item.role === "meter" ? (
          <Field
            label="Produto"
            value={item.product}
            onChange={(v) => onChange({ product: v })}
          />
        ) : null}
        {showMesh ? (
          <>
            <Field
              label="TAG da malha"
              value={item.meshTag}
              onChange={(v) => onChange({ meshTag: v })}
            />
            <Field
              label="N/S da malha"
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
          </>
        ) : null}
      </div>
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

  const roles = rolesFor(draft.kind);
  const hiddenCount = draft.instruments.filter(
    (item) => !roles.includes(item.role),
  ).length;

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(draft);
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-serif text-lg text-navy">{title}</h3>
        <button
          type="button"
          onClick={onCancel}
          className="text-xs font-medium text-navy/45 hover:text-navy"
        >
          Fechar
        </button>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <Field
          label="Tipo do sistema"
          value={draft.systemType}
          onChange={(v) => set("systemType", v)}
          required
        />
        <Field
          label="Local da instalação"
          value={draft.installLocation}
          onChange={(v) => set("installLocation", v)}
        />
        <Field
          label="TAG do sistema"
          value={draft.tag}
          onChange={(v) => set("tag", v)}
        />
        <label className="block text-sm">
          <span className={labelClass}>Conjunto</span>
          <select
            value={draft.kind}
            onChange={(e) => set("kind", e.target.value as ClientAssemblyKind)}
            className={inputClass}
          >
            {CLIENT_ASSEMBLY_KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
        <Field
          label="Fabricante do conjunto"
          value={draft.manufacturer}
          onChange={(v) => set("manufacturer", v)}
        />
        <Field
          label="Modelo do conjunto"
          value={draft.model}
          onChange={(v) => set("model", v)}
        />
        <Field
          label="N/S do conjunto"
          value={draft.serialNumber}
          onChange={(v) => set("serialNumber", v)}
        />
        <Field
          label="TAG do preset / conjunto"
          value={draft.assemblyTag}
          onChange={(v) => set("assemblyTag", v)}
        />
      </div>

      {roles.map((role) => {
        const list = draft.instruments.filter((item) => item.role === role);
        return (
          <section key={role} className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <h4 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brass">
                {ROLE_PLURAL[role]} · {list.length}
              </h4>
              <button
                type="button"
                onClick={() => addInstrument(role)}
                className="rounded-lg border border-navy/15 bg-white px-3 py-1.5 text-xs font-semibold text-navy hover:border-brass/40"
              >
                + {instrumentRoleLabel(role)}
              </button>
            </div>
            {list.length === 0 ? (
              <p className="text-xs text-navy/45">Nenhum cadastrado.</p>
            ) : (
              list.map((item, index) => (
                <InstrumentCard
                  key={item.id}
                  item={item}
                  index={index}
                  onChange={(patch) => patchInstrument(item.id, patch)}
                  onRemove={() => removeInstrument(item.id)}
                />
              ))
            )}
          </section>
        );
      })}
      {hiddenCount > 0 ? (
        <p className="text-xs text-navy/50">
          {hiddenCount} instrumento(s) de outro tipo de conjunto ficam
          guardados, sem aparecer aqui.
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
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
