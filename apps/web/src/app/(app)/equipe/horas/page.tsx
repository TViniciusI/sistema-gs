import { redirect } from "next/navigation";

/** Horas de campo vive como subaba de Funcionários. */
export default async function EquipeHorasRedirect({
  searchParams,
}: {
  searchParams: Promise<{
    tech?: string;
    month?: string;
    from?: string;
    to?: string;
  }>;
}) {
  const params = await searchParams;
  const qs = new URLSearchParams({ tab: "horas" });
  if (params.tech) qs.set("tech", params.tech);
  if (params.from) qs.set("from", params.from);
  if (params.to) qs.set("to", params.to);
  if (params.month) qs.set("month", params.month);
  redirect(`/equipe?${qs.toString()}`);
}
