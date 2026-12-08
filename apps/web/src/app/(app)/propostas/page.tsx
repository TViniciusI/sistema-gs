import { PageHeader } from "@/components/ui";
import { listCampoClients } from "@/lib/campo-data";
import { PropostaBoard } from "./proposta-board";

export const dynamic = "force-dynamic";

export default async function PropostasPage() {
  const clients = await listCampoClients();

  return (
    <div>
      <PageHeader
        eyebrow="Comercial"
        title="Propostas"
        description="Acompanhe propostas emitidas, aprovadas e canceladas. Gere a partir do cliente; a OS só nasce depois da aprovação."
      />
      <PropostaBoard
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
