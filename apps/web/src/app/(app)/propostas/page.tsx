import { PageHeader } from "@/components/ui";
import { listCampoClients } from "@/lib/campo-data";
import { listSavedProposals } from "@/lib/proposta/drive-store";
import { PropostaBoard } from "./proposta-board";

export const dynamic = "force-dynamic";

export default async function PropostasPage() {
  const [clients, saved] = await Promise.all([
    listCampoClients(),
    listSavedProposals(),
  ]);

  return (
    <div>
      <PageHeader
        eyebrow="Comercial"
        title="Propostas"
        description="Salve a proposta no Drive. Ela fica aguardando a aprovação do cliente. A OS só é gerada depois dessa confirmação."
      />
      <PropostaBoard
        saved={saved.proposals}
        savedError={saved.ok ? "" : saved.error || ""}
        driveFolderUrl={saved.folderUrl || ""}
        clients={clients
          .map((client) => ({
            id: client.id,
            name: client.name,
            cnpj: client.cnpj,
            place: [client.city, client.state].filter(Boolean).join("/"),
          }))
          .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))}
      />
    </div>
  );
}
