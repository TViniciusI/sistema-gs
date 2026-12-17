import Link from "next/link";
import { notFound } from "next/navigation";
import {
  OsCatalogAlert,
  type CatalogAlertItem,
} from "@/components/certificados/os-catalog-alert";
import { OsCertificadosBoard } from "@/components/certificados/os-certificados-board";
import { LazyOsDrivePanel } from "@/components/os/lazy-os-drive-panel";
import { PageHeader } from "@/components/ui";
import { getProfile } from "@/lib/auth";
import {
  certificatesForOs,
  getCampoOrder,
  groupCertificatesByKind,
  listCampoCalibrations,
  loadOsCatalogCheck,
  rawOsSlots,
  resolveCampoOsNumber,
  stripDevTestPersonNames,
} from "@/lib/campo-data";
import {
  certificateCalibrationDate,
  nextCalibrationDateFrom,
} from "@/lib/certificado/dates";
import {
  certificateSignatory,
  osFuncoesFromRaw,
} from "@/lib/certificado/signatory";

export const dynamic = "force-dynamic";

function text(value: unknown) {
  return String(value ?? "").trim();
}

export default async function OsCertificadosPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ kind?: string }>;
}) {
  const { id } = await params;
  const { kind: kindFilter } = await searchParams;
  void resolveCampoOsNumber(id);
  // Drive em segundo plano — listosdrive não bloqueia a grade de certificados.
  const [os, calibrations] = await Promise.all([
    getCampoOrder(id),
    listCampoCalibrations(),
  ]);
  if (!os) notFound();

  const rows = certificatesForOs(os, calibrations);
  const groups = groupCertificatesByKind(rows);
  const withCalib = rows.filter((r) => r.hasCalibration).length;

  const [catalog, profile] = await Promise.all([
    loadOsCatalogCheck(os, calibrations),
    getProfile(),
  ]);
  const canFix = profile?.role === "admin" || profile?.role === "office";
  const rawById = new Map(rawOsSlots(os).map((s) => [text(s.id), s]));
  const staleById = new Map(catalog.issues.map((i) => [i.slotId, i]));
  const alertItems: CatalogAlertItem[] = catalog.issues.map((issue) => {
    const inst = issue.replacement;
    return {
      slotId: issue.slotId,
      certificateNumber: issue.certificateNumber,
      kind: issue.kind,
      hasCalibration: Boolean(issue.jobId),
      product: issue.product,
      oldLabel: [
        issue.old.tag && `TAG ${issue.old.tag}`,
        issue.old.serialNumber && `N/S ${issue.old.serialNumber}`,
        issue.old.presetTag && `Preset ${issue.old.presetTag}`,
      ]
        .filter(Boolean)
        .join(" · "),
      newLabel: inst
        ? [
            inst.tag && `TAG ${inst.tag}`,
            inst.serialNumber && `N/S ${inst.serialNumber}`,
            [inst.system.tag, inst.system.assemblyTag && `Preset ${inst.system.assemblyTag}`]
              .filter(Boolean)
              .join(" / "),
            inst.system.installLocation,
          ]
            .filter(Boolean)
            .join(" · ")
        : "",
      action: issue.action,
      summary: issue.summary,
    };
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Calibração"
        title={`Certificados · OS GS ${os.number}`}
        description={
          [
            os.clientName,
            `${rows.length} certificado(s)`,
            withCalib ? `${withCalib} com calibração` : null,
          ]
            .filter(Boolean)
            .join(" · ") ||
          "Slots da OS — volumétrica, temperatura, densidade e demais tipos."
        }
        action={
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/os/${os.id}`}
              className="rounded-xl border border-navy/15 bg-white px-4 py-2.5 text-sm font-medium text-navy hover:bg-paper"
            >
              Voltar à OS
            </Link>
            <Link
              href={`/os/${os.id}/livro`}
              className="rounded-xl border border-navy/15 bg-white px-4 py-2.5 text-sm font-medium text-navy hover:bg-paper"
            >
              Livro
            </Link>
            <Link
              href="/calibracao"
              className="rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-brass hover:bg-navy-2"
            >
              Calibrações
            </Link>
          </div>
        }
      />

      <section className="rounded-3xl border border-navy/10 bg-gradient-to-br from-white via-white to-paper p-5 md:p-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brass">
          Organização
        </p>
        <h2 className="mt-1 font-serif text-xl text-navy">
          Por tipo · status · PDF
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-navy/60">
          Use os chips de tipo para focar (vazão, temperatura, densidade…). Nos
          slots sem calibração, use <strong>Preencher calibração</strong> na
          bancada do escritório — sem precisar abrir o app.
        </p>
      </section>

      <OsCatalogAlert osId={os.id} items={alertItems} canFix={canFix} />

      <LazyOsDrivePanel osNumber={os.number} focus="certificates" />

      <OsCertificadosBoard
        osId={os.id}
        initialKind={kindFilter?.trim() || ""}
        groups={groups.map((group) => ({
          kind: group.kind,
          label: group.label,
          stats: group.stats,
          items: group.items.map((row) => {
            const slot = row.slot;
            const job = row.job;
            const raw = (job?.raw || {}) as Record<string, unknown>;
            const slotRaw = rawById.get(slot.id) || {};
            const stale = staleById.get(slot.id);
            return {
              slotId: slot.id,
              kind: slot.kind || group.kind,
              certificateNumber: slot.certificateNumber || job?.number || "",
              equipmentTag: slot.equipmentTag || job?.equipmentTag || "",
              equipmentType: slot.equipmentType || job?.equipmentType || "",
              serialNumber: slot.serialNumber || text(raw.serialNumber),
              manufacturer: slot.manufacturer || text(raw.manufacturer),
              model: slot.model || text(raw.model),
              installLocation: slot.installLocation || text(raw.site),
              jobStatus: job?.status || "",
              hasCalibration: row.hasCalibration,
              // PDFs oficiais ficam no painel Drive (lazy); grade não espera listosdrive.
              hasPdf: false,
              pdfUrl: "",
              calibrationDate: certificateCalibrationDate(
                text(raw.calibrationDate),
                text(slotRaw.labelDate) || slot.labelDate,
              ),
              nextCalibrationDate:
                text(raw.nextCalibrationDate) ||
                nextCalibrationDateFrom(
                  certificateCalibrationDate(
                    text(raw.calibrationDate),
                    text(slotRaw.labelDate) || slot.labelDate,
                  ),
                ),
              technicianName: stripDevTestPersonNames(
                certificateSignatory({
                  stored: text(raw.technicianName),
                  fieldTechnicianName: text(raw.fieldTechnicianName),
                  osTechnicianName: os.technicianName,
                  funcoes: osFuncoesFromRaw(os.raw),
                }) ||
                  text(raw.technicianName) ||
                  text(raw.fieldTechnicianName),
              ),
              jobId: job?.id || slot.jobId || text(slotRaw.jobId) || "",
              product: text(raw.fluid) || text(slotRaw.product),
              systemTag: text(slotRaw.systemTag) || text(raw.systemTag),
              presetTag: text(slotRaw.presetTag) || text(raw.presetTag),
              staleCatalog: stale ? stale.summary : "",
            };
          }),
        }))}
      />
    </div>
  );
}
