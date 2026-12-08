"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateEquipeUser } from "@/app/(app)/equipe/actions";
import {
  STAFF_MODULES,
  isGeneralAccess,
  parsePermissionKeys,
  serializePermissions,
} from "@/lib/campo-data/staff-modules";
import { UserDecideActions } from "./user-decide-actions";

const ROLES = [
  { value: "tecnico", label: "Técnico" },
  { value: "admin", label: "Administrativo" },
  { value: "ambos", label: "Ambos" },
];

export function UserAdminControls({
  email,
  login,
  status,
  role,
  active,
  permissions,
  cargo,
}: {
  email: string;
  login: string;
  status: string;
  role: string;
  active: boolean;
  permissions: string;
  cargo: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [roleValue, setRoleValue] = useState(role || "tecnico");
  const [cargoValue, setCargoValue] = useState(cargo || "");
  const [general, setGeneral] = useState(() => isGeneralAccess(permissions));
  const [selected, setSelected] = useState(
    () => new Set(parsePermissionKeys(permissions)),
  );

  const selectedSummary = useMemo(() => {
    if (general) return "Acesso Geral";
    if (selected.size === 0) return "Nenhum módulo liberado";
    return STAFF_MODULES.filter((m) => selected.has(m.key))
      .map((m) => m.label)
      .join(", ");
  }, [general, selected]);

  function run(patch: {
    role?: string;
    active?: boolean;
    permissions?: string;
    cargo?: string;
  }) {
    setError(null);
    setOk(null);
    startTransition(async () => {
      const result = await updateEquipeUser({
        email,
        login,
        ...patch,
      });
      if (!result.ok) {
        setError(result.error || "Falha ao atualizar.");
        return;
      }
      if (patch.permissions != null) {
        setOk(
          "Permissões salvas no app e no sistema. Peça para sair e entrar de novo.",
        );
      }
      router.refresh();
    });
  }

  function toggleModule(key: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  return (
    <div className="flex w-full min-w-[220px] flex-col gap-2">
      <UserDecideActions email={email} login={login} status={status} />
      <div className="flex flex-wrap items-center gap-1.5">
        <select
          value={roleValue}
          disabled={pending}
          onChange={(e) => {
            setRoleValue(e.target.value);
            run({ role: e.target.value });
          }}
          className="rounded-lg border border-navy/15 bg-white px-2 py-1 text-[11px] text-navy"
        >
          {ROLES.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={pending}
          onClick={() => run({ active: !active })}
          className="rounded-lg border border-navy/15 bg-paper px-2 py-1 text-[11px] font-semibold text-navy hover:border-brass/40 disabled:opacity-60"
        >
          {active ? "Desativar" : "Ativar"}
        </button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <input
          value={cargoValue}
          onChange={(e) => setCargoValue(e.target.value)}
          placeholder="Cargo"
          className="min-w-[140px] flex-1 rounded-lg border border-navy/15 bg-white px-2 py-1 text-[11px] text-navy"
        />
        <button
          type="button"
          disabled={pending}
          onClick={() => run({ cargo: cargoValue })}
          className="rounded-lg bg-navy px-2 py-1 text-[11px] font-semibold text-paper disabled:opacity-60"
        >
          Cargo
        </button>
      </div>

      <div className="rounded-xl border border-navy/10 bg-paper/50 p-2.5">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-brass">
          Permissões no app e no sistema
        </p>
        <p className="mt-1 text-[11px] text-navy/55">{selectedSummary}</p>
        <p className="mt-1 text-[11px] text-navy/45">
          Vale no GS Campo e no escritório web (menu e telas).
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              setGeneral(true);
              setSelected(new Set(STAFF_MODULES.map((m) => m.key)));
            }}
            className={[
              "rounded-full border px-2.5 py-1 text-[11px] font-semibold transition",
              general
                ? "border-brass bg-navy text-brass"
                : "border-navy/15 bg-white text-navy hover:border-brass/40",
            ].join(" ")}
          >
            Acesso Geral
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => setGeneral(false)}
            className={[
              "rounded-full border px-2.5 py-1 text-[11px] font-semibold transition",
              !general
                ? "border-brass bg-navy text-brass"
                : "border-navy/15 bg-white text-navy hover:border-brass/40",
            ].join(" ")}
          >
            Personalizado
          </button>
        </div>

        {!general ? (
          <div className="mt-2.5 space-y-1.5">
            <p className="text-[11px] text-navy/50">
              Marque os módulos liberados no app e no sistema:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {STAFF_MODULES.map((mod) => {
                const on = selected.has(mod.key);
                return (
                  <button
                    key={mod.key}
                    type="button"
                    disabled={pending}
                    onClick={() => toggleModule(mod.key)}
                    title={mod.key}
                    className={[
                      "rounded-full border px-2.5 py-1 text-left text-[11px] font-medium transition",
                      on
                        ? "border-brass/50 bg-brass/15 text-navy"
                        : "border-navy/10 bg-white text-navy/55 hover:border-navy/25",
                    ].join(" ")}
                  >
                    {on ? "✓ " : ""}
                    {mod.label}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        <button
          type="button"
          disabled={pending}
          onClick={() =>
            run({
              permissions: serializePermissions(general, selected),
            })
          }
          className="mt-2.5 rounded-lg bg-navy px-3 py-1.5 text-[11px] font-semibold text-brass hover:bg-navy-2 disabled:opacity-60"
        >
          {pending ? "Salvando…" : "Salvar permissões"}
        </button>
      </div>

      {error ? <p className="text-[11px] text-red-700">{error}</p> : null}
      {ok ? <p className="text-[11px] text-ok">{ok}</p> : null}
    </div>
  );
}
