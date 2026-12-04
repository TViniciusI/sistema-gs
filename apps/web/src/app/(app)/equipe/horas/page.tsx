import { redirect } from "next/navigation";

export default async function EquipeHorasRedirect({
  searchParams,
}: {
  searchParams: Promise<{ tech?: string; month?: string }>;
}) {
  const params = await searchParams;
  const qs = new URLSearchParams({ tab: "horas" });
  if (params.tech) qs.set("tech", params.tech);
  if (params.month) qs.set("month", params.month);
  redirect(`/documentos?${qs.toString()}`);
}
