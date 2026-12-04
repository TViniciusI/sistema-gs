import { Suspense } from "react";
import { ArquivosBrowser } from "@/components/arquivos/arquivos-browser";
import type { ArquivoOsBundle } from "@/components/arquivos/arquivos-browser";
import { PageHeader } from "@/components/ui";
import {
  CAMPO_DRIVE_ROOT_URL,
  getCampoDriveStatus,
  getKnownOsDriveFolders,
  listCampoOrders,
} from "@/lib/campo-data";
import {
  campoOsStatusLabel,
  campoOsStatusTone,
} from "@/lib/campo-data/labels";

export const dynamic = "force-dynamic";

function normalizeStatus(status: string) {
  return status.trim().toLowerCase().replace(/\s+/g, "");
}

function isOpenStatus(status: string) {
  return normalizeStatus(status) !== "encerrada";
}

export default async function ArquivosPage() {
  // Só lista OS + status do Drive. listosdrive por OS fica no cliente ao escolher.
  const [drive, orders] = await Promise.all([
    getCampoDriveStatus(),
    listCampoOrders(),
  ]);

  const ranked = [...orders].sort((a, b) => {
    const aOpen = isOpenStatus(a.status) ? 0 : 1;
    const bOpen = isOpenStatus(b.status) ? 0 : 1;
    if (aOpen !== bOpen) return aOpen - bOpen;
    return b.number.localeCompare(a.number, "pt-BR");
  });

  const bundles: ArquivoOsBundle[] = ranked.map((os) => {
    const known = getKnownOsDriveFolders(os.number);
    return {
      osId: os.id,
      osNumber: os.number,
      clientName: os.clientName,
      statusLabel: campoOsStatusLabel(os.status),
      statusTone: campoOsStatusTone(os.status),
      folderUrl: known?.url || "",
      open: isOpenStatus(os.status),
      items: [],
      lazy: true as const,
    };
  });

  return (
    <div>
      <PageHeader
        eyebrow="Operação"
        title="Arquivos / Drive"
        description="Escolha a OS no topo — os arquivos do Drive carregam na hora, sem travar a página."
      />
      <Suspense
        fallback={
          <p className="rounded-2xl border border-dashed border-navy/15 bg-white px-4 py-12 text-center text-sm text-muted">
            Carregando arquivos…
          </p>
        }
      >
        <ArquivosBrowser
          driveEmail={drive.ownerEmail || ""}
          driveRootUrl={drive.folderUrl || CAMPO_DRIVE_ROOT_URL}
          bundles={bundles}
        />
      </Suspense>
    </div>
  );
}
