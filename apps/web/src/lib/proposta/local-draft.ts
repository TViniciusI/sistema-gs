import type { ProposalDraft } from "./model";

const STORAGE_PREFIX = "gs-proposta:v3:";

export function newProposalDraftKey(clientId: string): string {
  return `${STORAGE_PREFIX}${clientId}`;
}

export function savedProposalDraftKey(clientId: string, proposalId: string): string {
  return `${STORAGE_PREFIX}${clientId}:salva:${proposalId}`;
}

export function readLocalProposalDraft(key: string): Partial<ProposalDraft> | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ProposalDraft>;
    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.items)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeLocalProposalDraft(key: string, draft: ProposalDraft) {
  try {
    window.localStorage.setItem(key, JSON.stringify(draft));
  } catch {
    /* armazenamento cheio ou bloqueado: a proposta continua na tela */
  }
}

export function clearLocalProposalDraft(key: string) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* sem rascunho local */
  }
}

/** Rascunho novo deste cliente que ainda não foi salvo no Drive. */
export function hasUnsavedNewProposal(clientId: string): boolean {
  const draft = readLocalProposalDraft(newProposalDraftKey(clientId));
  return Boolean(draft && draft.clientId === clientId && !draft.id);
}
