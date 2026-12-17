import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { ProposalEditor } from "@/components/proposta/proposal-editor";
import { getCampoClient, listCampoOrders } from "@/lib/campo-data";
import {
  AD_HOC_CLIENT_ID,
  blankProposalSeed,
  buildProposalSeed,
} from "@/lib/proposta/seed";

export const dynamic = "force-dynamic";

export default async function PropostaPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
  }).format(new Date());
  const adHoc = id === AD_HOC_CLIENT_ID;
  const client = adHoc ? null : await getCampoClient(id);
  if (!adHoc && !client) notFound();
  const seed = client ? buildProposalSeed(client, today) : blankProposalSeed(today);
  const clientName = (client?.name || "").trim().toLowerCase();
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
          title={client ? `Proposta · ${client.name}` : "Nova proposta avulsa"}
          description={
            client
              ? "Dados do cliente já preenchidos. Ajuste as quantidades do escopo e os produtos desta proposta, complete vazões e valores, imprima no layout do book GS e, com a aprovação do cliente, gere a OS."
              : "Proposta sem cadastro prévio: preencha os dados do cliente, imprima no layout do book GS e, com a aprovação, gere a OS."
          }
        />
      </div>
      <ProposalEditor seed={seed} existingOrders={existingOrders} />
    </div>
  );
}
