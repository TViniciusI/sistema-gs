import { PageHeader } from "@/components/ui";
import { ProposalEditor } from "@/components/proposta/proposal-editor";
import { getCampoClient, listCampoOrders } from "@/lib/campo-data";
import { normalizeProposalDraft } from "@/lib/proposta/draft";
import { loadSavedProposal } from "@/lib/proposta/drive-store";
import { SavedProposalLocal } from "./saved-proposal-local";
import {
  AD_HOC_CLIENT_ID,
  blankProposalSeed,
  buildProposalSeed,
} from "@/lib/proposta/seed";

export const dynamic = "force-dynamic";

export default async function PropostaSalvaPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const saved = await loadSavedProposal(decodeURIComponent(id));
  if (!saved) return <SavedProposalLocal id={decodeURIComponent(id)} />;

  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
  }).format(new Date());
  const adHoc = saved.clientId === AD_HOC_CLIENT_ID || !saved.clientId;
  const client = adHoc ? null : await getCampoClient(saved.clientId);
  const seed = client ? buildProposalSeed(client, today) : blankProposalSeed(today);
  const draft = normalizeProposalDraft(saved, seed);
  const clientName = (draft.clientName || "").trim().toLowerCase();
  const existingOrders = clientName
    ? (await listCampoOrders())
        .filter((os) => os.clientName.trim().toLowerCase() === clientName)
        .slice(0, 8)
        .map((os) => ({
          id: os.id,
          number: os.number,
          status: os.status,
        }))
    : [];

  return (
    <div>
      <div className="no-print">
        <PageHeader
          eyebrow="Propostas"
          title={`${draft.number} · ${draft.clientName || "Proposta"}`}
          description="Proposta salva no Drive. Edite, revise ou confirme a aprovação para gerar a OS."
        />
      </div>
      <ProposalEditor
        seed={seed}
        existingOrders={existingOrders}
        initialDraft={draft}
        askRevision
      />
    </div>
  );
}
