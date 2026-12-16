import {
  addDaysIso,
  normalizeSignatureMode,
  type ProposalDraft,
  type ProposalStatus,
} from "@/lib/proposta/model";

export const PROPOSAL_STORAGE_PREFIX = "gs-proposta:v2:";

export type ProposalListItem = {
  clientId: string;
  number: string;
  revision: string;
  clientName: string;
  cnpj: string;
  issueDate: string;
  status: ProposalStatus;
  updatedAt: string;
  totalHint: string;
};

export function normalizeProposalStatus(value: unknown): ProposalStatus {
  if (
    value === "rascunho" ||
    value === "emitida" ||
    value === "aprovada" ||
    value === "cancelada"
  ) {
    return value;
  }
  return "rascunho";
}

export function proposalStorageKey(clientId: string): string {
  return PROPOSAL_STORAGE_PREFIX + clientId;
}

export function loadProposalDraft(
  clientId: string,
  today: string,
): ProposalDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(proposalStorageKey(clientId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ProposalDraft>;
    if (!parsed || parsed.clientId !== clientId || !Array.isArray(parsed.items)) {
      return null;
    }
    const saved = parsed as ProposalDraft;
    const validUntil =
      saved.validUntil && saved.validUntil >= today
        ? saved.validUntil
        : addDaysIso(today, 14);
    return {
      ...saved,
      signatureMode: normalizeSignatureMode(saved.signatureMode),
      status: normalizeProposalStatus(saved.status),
      issueDate: today,
      validUntil,
      updatedAt: saved.updatedAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveProposalDraft(draft: ProposalDraft): void {
  if (typeof window === "undefined") return;
  try {
    const next: ProposalDraft = {
      ...draft,
      status: normalizeProposalStatus(draft.status),
      signatureMode: normalizeSignatureMode(draft.signatureMode),
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(
      proposalStorageKey(draft.clientId),
      JSON.stringify(next),
    );
  } catch {
    /* storage cheio ou bloqueado */
  }
}

export function removeProposalDraft(clientId: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(proposalStorageKey(clientId));
  } catch {
    /* ignore */
  }
}

export function listStoredProposals(): ProposalListItem[] {
  if (typeof window === "undefined") return [];
  const items: ProposalListItem[] = [];
  for (let i = 0; i < window.localStorage.length; i += 1) {
    const key = window.localStorage.key(i);
    if (!key || !key.startsWith(PROPOSAL_STORAGE_PREFIX)) continue;
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const draft = JSON.parse(raw) as Partial<ProposalDraft>;
      if (!draft?.clientId || !Array.isArray(draft.items)) continue;
      items.push({
        clientId: draft.clientId,
        number: String(draft.number || "—"),
        revision: String(draft.revision || ""),
        clientName: String(draft.clientName || "Cliente"),
        cnpj: String(draft.cnpj || ""),
        issueDate: String(draft.issueDate || ""),
        status: normalizeProposalStatus(draft.status),
        updatedAt: String(draft.updatedAt || ""),
        totalHint: String(draft.taxes || ""),
      });
    } catch {
      /* ignore bad entry */
    }
  }
  return items.sort((a, b) => {
    const ta = a.updatedAt || a.issueDate;
    const tb = b.updatedAt || b.issueDate;
    return tb.localeCompare(ta);
  });
}

export function patchProposalStatus(
  clientId: string,
  status: ProposalStatus,
): ProposalDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(proposalStorageKey(clientId));
    if (!raw) return null;
    const draft = JSON.parse(raw) as ProposalDraft;
    const next: ProposalDraft = {
      ...draft,
      status,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(
      proposalStorageKey(clientId),
      JSON.stringify(next),
    );
    return next;
  } catch {
    return null;
  }
}
