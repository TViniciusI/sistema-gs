import { PageHeader } from "@/components/ui";
import { listCampoOrders } from "@/lib/campo-data";
import { PropostaBoard } from "./proposta-board";

export const dynamic = "force-dynamic";

export default async function PropostasPage() {
  const orders = await listCampoOrders();

  return (
    <div>
      <PageHeader
        eyebrow="Operação"
        title="Propostas"
        description="Escolha uma OS para gerar a proposta técnica comercial já preenchida com os dados dela."
      />
      <PropostaBoard
        orders={orders.map((os) => ({
          id: os.id,
          number: os.number,
          status: os.status,
          clientName: os.clientName,
          startsAt: os.startsAt,
        }))}
      />
    </div>
  );
}
