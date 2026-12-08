import Link from "next/link";
import { CampoTechBoard } from "@/components/campo/campo-tech-board";
import { PageHeader } from "@/components/ui";
import { getProfile } from "@/lib/auth";
import {
  isTechOpenStatus,
  listCampoOrders,
  toTechOsLite,
} from "@/lib/campo-data";

export const dynamic = "force-dynamic";

const CAMPO_URL =
  process.env.NEXT_PUBLIC_CAMPO_URL?.trim() || "https://gs-campo.netlify.app";

export default async function CampoPage() {
  const [profile, orders] = await Promise.all([
    getProfile(),
    listCampoOrders(),
  ]);

  const techOrders = orders
    .filter((os) => isTechOpenStatus(os.status))
    .map(toTechOsLite);

  return (
    <div>
      <PageHeader
        eyebrow="Campo"
        title="Área do técnico"
        description="Mesma área do app: abra a OS, preencha o RDO e imprima adesivos pelo sistema. Fotos e calibração avançada ainda podem ir no GS Campo."
        action={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/os"
              className="rounded-xl border border-navy/15 bg-white px-4 py-2.5 text-sm font-medium text-navy hover:bg-paper"
            >
              Todas as OS
            </Link>
            <a
              href={CAMPO_URL}
              target="_blank"
              rel="noreferrer"
              className="rounded-xl border border-navy/15 bg-white px-4 py-2.5 text-sm font-medium text-navy hover:bg-paper"
            >
              Abrir PWA ↗
            </a>
          </div>
        }
      />
      <CampoTechBoard
        orders={techOrders}
        profileName={profile?.full_name || ""}
      />
    </div>
  );
}
