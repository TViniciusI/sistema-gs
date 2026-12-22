import type { ProposalDraft } from "./model";

const KEY = "gs-propostas-salvas:v1";

function readAll(): ProposalDraft[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ProposalDraft =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as ProposalDraft).id === "string" &&
        Boolean((item as ProposalDraft).id),
    );
  } catch {
    return [];
  }
}

/** Cópia local da proposta salva, para reabrir enquanto o Drive ainda não devolve o arquivo. */
export function rememberSavedProposal(draft: ProposalDraft) {
  if (!draft.id) return;
  try {
    const next = [draft, ...readAll().filter((item) => item.id !== draft.id)].slice(
      0,
      80,
    );
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* a proposta já está no Drive; a lista local é só apoio */
  }
}

export function listLocalSavedProposals(): ProposalDraft[] {
  return readAll();
}

export function loadLocalSavedProposal(id: string): ProposalDraft | null {
  return readAll().find((item) => item.id === id) ?? null;
}

export function forgetSavedProposal(id: string) {
  if (!id) return;
  try {
    window.localStorage.setItem(
      KEY,
      JSON.stringify(readAll().filter((item) => item.id !== id)),
    );
  } catch {
    /* a lista local é só apoio */
  }
}
