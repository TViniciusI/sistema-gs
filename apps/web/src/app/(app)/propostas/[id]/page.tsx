import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { ProposalEditor } from "@/components/proposta/proposal-editor";
import {
  getCampoClient,
  getCampoOrder,
  listCampoClients,
} from "@/lib/campo-data";
import { buildProposalSeed, findClientForOrder } from "@/lib/proposta/seed";

export const dynamic = "force-dynamic";

export default async function PropostaPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const order = await getCampoOrder(id);
  if (!order) notFound();

  const clients = await listCampoClients().catch(() => []);
  const match = findClientForOrder(order, clients);
  const client = match ? ((await getCampoClient(match.id)) ?? match) : null;
  const seed = buildProposalSeed(
    order,
    client,
    new Intl.DateTimeFormat("sv-SE", {
      timeZone: "America/Sao_Paulo",
    }).format(new Date()),
  );

  return (
    <div>
      <div className="no-print">
        <PageHeader
          eyebrow="Propostas"
          title={`Proposta · OS GS ${order.number}`}
          description="Dados da OS e do cliente já preenchidos. Complete vazões e valores e imprima no layout do book GS."
        />
      </div>
      <ProposalEditor seed={seed} />
    </div>
  );
}
