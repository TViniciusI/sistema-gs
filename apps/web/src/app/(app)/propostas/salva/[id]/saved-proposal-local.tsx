"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/ui";
import { ProposalEditor } from "@/components/proposta/proposal-editor";
import { normalizeProposalDraft } from "@/lib/proposta/draft";
import { loadLocalSavedProposal } from "@/lib/proposta/local-saved";
import type { ProposalDraft } from "@/lib/proposta/model";
import {
  AD_HOC_CLIENT_ID,
  blankProposalSeed,
  type ProposalSeed,
} from "@/lib/proposta/seed";

function seedFromDraft(draft: ProposalDraft): ProposalSeed {
  const today = draft.issueDate || new Date().toISOString().slice(0, 10);
  const seed = blankProposalSeed(today);
  return {
    ...seed,
    clientId: draft.clientId || AD_HOC_CLIENT_ID,
    clientName: draft.clientName,
    cnpj: draft.cnpj,
    site: draft.site,
    contact: {
      name: draft.requester,
      phone: draft.phone,
      email: draft.email,
    },
    client: {
      ...seed.client,
      name: draft.clientName,
      cnpj: draft.cnpj,
      requester: draft.requester,
      address: draft.address,
      site: draft.site,
      phone: draft.phone,
      email: draft.email,
    },
  };
}

export function SavedProposalLocal({ id }: { id: string }) {
  const [draft, setDraft] = useState<ProposalDraft | null | undefined>(undefined);

  useEffect(() => {
    setDraft(loadLocalSavedProposal(id));
  }, [id]);

  if (draft === undefined) {
    return (
      <p className="rounded-3xl border border-navy/10 bg-white px-4 py-14 text-center text-sm text-muted">
        Abrindo proposta salva…
      </p>
    );
  }
  if (!draft) {
    return (
      <p className="rounded-2xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
        Esta proposta está no Drive. Abra neste mesmo navegador em que ela foi
        salva, ou atualize o script do Google Drive do escritório para abrir em
        outro computador.
      </p>
    );
  }

  const seed = seedFromDraft(draft);
  return (
    <div>
      <div className="no-print">
        <PageHeader
          eyebrow="Propostas"
          title={`${draft.number} · ${draft.clientName || "Proposta"}`}
          description="Proposta salva. Edite, revise ou confirme a aprovação para gerar a OS."
        />
      </div>
      <ProposalEditor
        seed={seed}
        initialDraft={normalizeProposalDraft(draft, seed)}
        askRevision
      />
    </div>
  );
}
