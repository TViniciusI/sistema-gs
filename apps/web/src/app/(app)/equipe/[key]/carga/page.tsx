import Link from "next/link";
import { notFound } from "next/navigation";
import { EquipeScheduleEditor } from "@/components/equipe/equipe-schedule-editor";
import { PageHeader } from "@/components/ui";
import { getProfile } from "@/lib/auth";
import { listCampoUsers } from "@/lib/campo-data";
import {
  decodeEquipePersonKey,
  matchesEquipePerson,
} from "@/lib/campo-data/equipe-keys";

export const dynamic = "force-dynamic";

export default async function EquipeCargaPage({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key: rawKey } = await params;
  const key = decodeEquipePersonKey(rawKey);
  const [profile, users] = await Promise.all([
    getProfile(),
    listCampoUsers(),
  ]);
  const user = users.find((u) => matchesEquipePerson(u, key));
  if (!user) notFound();

  const canEdit =
    profile?.role === "admin" || profile?.role === "office";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/equipe/${rawKey}`}
          className="text-sm text-navy/60 hover:text-navy"
        >
          ← Ficha do funcionário
        </Link>
        <Link
          href={`/equipe?tab=horas&tech=${encodeURIComponent(user.name)}`}
          className="text-sm text-navy/60 hover:text-navy"
        >
          Horas de campo →
        </Link>
      </div>
      <PageHeader
        eyebrow="Funcionários"
        title="Carga horária"
        description="Defina horas/dia e % de extra por dia da semana para o cálculo das horas extras."
      />
      <EquipeScheduleEditor
        email={user.email}
        login={user.login}
        name={user.name}
        jornada={user.jornada}
        canEdit={!!canEdit}
      />
    </div>
  );
}
