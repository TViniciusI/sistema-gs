import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Lista de funcionários vive no hub RH (/documentos). */
export default async function EquipePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; tech?: string; month?: string }>;
}) {
  const params = await searchParams;
  const qs = new URLSearchParams();
  const tab = params.tab?.trim();
  if (tab === "horas" || tab === "inativos" || tab === "pendentes") {
    qs.set("tab", tab);
  } else if (tab === "ativos" || tab === "funcionarios") {
    qs.set("tab", "ativos");
  } else {
    qs.set("tab", "ativos");
  }
  if (params.tech) qs.set("tech", params.tech);
  if (params.month) qs.set("month", params.month);
  redirect(`/documentos?${qs.toString()}`);
}
