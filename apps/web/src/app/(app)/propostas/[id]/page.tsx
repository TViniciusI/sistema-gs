import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { ProposalEditor } from "@/components/proposta/proposal-editor";
import { getCampoClient, listCampoOrders } from "@/lib/campo-data";
import { listSavedProposals } from "@/lib/proposta/drive-store";
import {
  AD_HOC_CLIENT_ID,
  blankProposalSeed,
  buildProposalSeed,
} from "@/lib/proposta/seed";
import { PropostaEntrada } from "../proposta-entrada";

export const dynamic = "force-dynamic";

export default async function PropostaPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ nova?: string; continuar?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const fresh = query.nova === "1";
  const resume = query.continuar === "1";
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
  }).format(new Date());
  const adHoc = id === AD_HOC_CLIENT_ID;
  const client = adHoc ? null : await getCampoClient(id);
  if (!adHoc && !client) notFound();
  const seed = client ? buildProposalSeed(client, today) : blankProposalSeed(today);
  const clientName = (client?.name || "").trim();
  const existingOrders = clientName
    ? (await listCampoOrders())
        .filter((os) => os.clientName.trim().toLowerCase() === clientName.toLowerCase())
        .slice(0, 8)
        .map((os) => ({
          id: os.id,
          number: os.number,
          status: os.status,
        }))
    : [];
  const listed = fresh || resume ? null : await listSavedProposals();
  const saved = (listed?.proposals || []).filter((item) => item.clientId === id);
  const editor = (
    <ProposalEditor seed={seed} existingOrders={existingOrders} fresh={fresh} />
  );

  return (
    <div>
      <div className="no-print">
        <PageHeader
          eyebrow="Propostas"
          title={
            fresh || resume
              ? client
                ? `Proposta · ${client.name}`
                : "Nova proposta avulsa"
              : client
                ? client.name
                : "Proposta avulsa"
          }
          description={
            fresh || resume
              ? client
                ? "Dados do cliente já preenchidos. Complete vazões e valores, imprima no layout do book GS e, com a aprovação do cliente, gere a OS."
                : "Proposta sem cadastro prévio: preencha os dados do cliente, imprima no layout do book GS e, com a aprovação, gere a OS."
              : "Se este cliente já tiver proposta salva, escolha começar uma nova ou revisar a antiga."
          }
        />
      </div>
      {fresh || resume ? (
        editor
      ) : (
        <PropostaEntrada
          clientId={id}
          clientName={clientName || "Proposta avulsa"}
          saved={saved}
          editor={editor}
        />
      )}
    </div>
  );
}
