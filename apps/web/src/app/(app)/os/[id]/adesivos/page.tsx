import { notFound } from "next/navigation";
import { AdesivoPrintBoard } from "@/components/os/adesivo-print-board";
import { PageHeader } from "@/components/ui";
import type { LabelCertItem } from "@/lib/adesivo/label";
import {
  certificatesForOs,
  getCampoOrder,
  listCampoCalibrations,
  rawOsSlots,
  resolveCampoOsNumber,
} from "@/lib/campo-data";

export const dynamic = "force-dynamic";

function text(value: unknown) {
  return String(value ?? "").trim();
}

export default async function OsAdesivosPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await resolveCampoOsNumber(id);
  const [os, calibrations] = await Promise.all([
    getCampoOrder(id),
    listCampoCalibrations(),
  ]);
  if (!os) notFound();

  const rows = certificatesForOs(os, calibrations);
  const rawById = new Map(rawOsSlots(os).map((s) => [text(s.id), s]));

  const items: LabelCertItem[] = rows.map((row) => {
    const slot = row.slot;
    const job = row.job;
    const raw = (job?.raw || {}) as Record<string, unknown>;
    const slotRaw = rawById.get(slot.id) || {};
    return {
      slotId: slot.id,
      jobId: job?.id || "",
      kind: slot.kind || text(raw.kind) || "volumetric",
      certificateNumber: slot.certificateNumber || job?.number || "",
      serialNumber: slot.serialNumber || text(raw.serialNumber),
      equipmentTag: slot.equipmentTag || job?.equipmentTag || "",
      systemTag: text(slotRaw.systemTag) || text(raw.systemTag),
      presetTag: text(slotRaw.presetTag) || text(raw.presetTag),
      installLocation: slot.installLocation || text(raw.site),
      product:
        text(slotRaw.product) || text(raw.fluid) || text(raw.product),
      labelDate: slot.labelDate,
      calibrationDate: text(raw.calibrationDate),
      osId: os.id,
    };
  });

  return (
    <div className="space-y-6">
      <div className="no-print">
        <PageHeader
          eyebrow="Campo / Escritório"
          title={`Adesivos · OS GS ${os.number}`}
          description={
            [
              os.clientName,
              `${items.length} certificado(s)`,
              "Layout igual ao app (imprimir / salvar PDF)",
            ]
              .filter(Boolean)
              .join(" · ")
          }
        />
      </div>
      <AdesivoPrintBoard
        osId={os.id}
        osNumber={os.number}
        items={items}
      />
    </div>
  );
}
