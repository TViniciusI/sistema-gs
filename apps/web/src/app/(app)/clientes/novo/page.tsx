import Link from "next/link";
import { ClientCreateForm } from "@/components/clientes/client-create-form";
import { PageHeader } from "@/components/ui";
import { listCampoClients } from "@/lib/campo-data";
import { buildClientNameSuggestions } from "@/lib/campo-data/client-name-suggestions";

export const dynamic = "force-dynamic";

export default async function NovoClientePage() {
  const clients = await listCampoClients();
  const suggestions = buildClientNameSuggestions(clients);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Cadastros"
        title="Novo cliente"
        description="Grava na mesma planilha/Drive do GS Campo — com busca de CNPJ na Receita. Nos nomes, digite a primeira letra para ver opções já usadas."
        action={
          <Link
            href="/clientes"
            className="rounded-xl border border-navy/15 bg-white px-4 py-2.5 text-sm font-medium text-navy hover:bg-paper"
          >
            Voltar
          </Link>
        }
      />
      <ClientCreateForm
        suggestions={{
          requesters: suggestions.requesters,
          baseNames: suggestions.baseNames,
          cargos: suggestions.cargos,
          services: suggestions.services,
        }}
      />
    </div>
  );
}
