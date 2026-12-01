"use client";

import { useActionState } from "react";
import {
  deleteClientSystemAction,
  type DeleteSystemState,
} from "./actions";

const initial: DeleteSystemState = {};

export function DeleteSystemButton({
  clientId,
  systemId,
  label,
}: {
  clientId: string;
  systemId: string;
  label: string;
}) {
  const [state, action, pending] = useActionState(
    deleteClientSystemAction,
    initial,
  );

  return (
    <form action={action} className="inline">
      <input type="hidden" name="clientId" value={clientId} />
      <input type="hidden" name="systemId" value={systemId} />
      <button
        type="submit"
        disabled={pending}
        title={`Apagar ${label}`}
        aria-label={`Apagar ${label}`}
        onClick={(event) => {
          if (
            !confirm(
              `Apagar “${label}” do cadastro? A alteração vai para a planilha e o GS Campo (após sync).`,
            )
          ) {
            event.preventDefault();
          }
        }}
        className="rounded-xl border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
      >
        Excluir
      </button>
      {state.error ? (
        <span className="ml-2 text-xs text-red-700">{state.error}</span>
      ) : null}
    </form>
  );
}
