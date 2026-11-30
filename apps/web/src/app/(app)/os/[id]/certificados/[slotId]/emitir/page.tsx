import Link from "next/link";
import { notFound } from "next/navigation";
import { CertificadoImpresso } from "@/components/certificados/certificado-impresso";
import { PrintToolbar } from "@/components/os/print-toolbar";
import {
  buildCalibrationWorkbench,
  certificatesForOs,
  getCampoCalibration,
  getCampoOrder,
  getCampoPublicCertificate,
  kindLabel,
  listCampoCalibrations,
} from "@/lib/campo-data";

export const dynamic = "force-dynamic";

function issueDateBr() {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date());
}

export default async function OsCertificadoEmitirPage({
  params,
}: {
  params: Promise<{ id: string; slotId: string }>;
}) {
  const { id, slotId } = await params;
  const [os, calibrations] = await Promise.all([
    getCampoOrder(id),
    listCampoCalibrations(),
  ]);
  if (!os) notFound();

  const rows = certificatesForOs(os, calibrations);
  const row =
    rows.find((r) => r.slot.id === slotId) ||
    rows.find((r) => r.job?.id === slotId) ||
    rows.find((r) => r.slot.certificateNumber === slotId);
  if (!row) notFound();

  const slot = row.slot;
  const jobId = row.job?.id || slot.jobId;
  const [fullJob, publicCert] = await Promise.all([
    jobId ? getCampoCalibration(jobId) : Promise.resolve(null),
    row.hasCalibration
      ? getCampoPublicCertificate({
          number: slot.certificateNumber || row.job?.number,
          jobId: jobId || undefined,
          osId: os.id,
        })
      : Promise.resolve(null),
  ]);
  const job = fullJob || row.job;
  const workbench = buildCalibrationWorkbench(job?.raw);
  const number =
    slot.certificateNumber || job?.number || publicCert?.number || "";
  const kind = publicCert?.kindLabel || kindLabel(slot.kind || job?.kind || "");
  const backHref = `/os/${os.id}/certificados/${encodeURIComponent(slot.id)}`;

  if (!row.hasCalibration || !job || !workbench.hasAny) {
    return (
      <div className="space-y-6">
        <PrintToolbar title={`Certificado ${number} · OS GS ${os.number}`} />
        <section className="no-print rounded-3xl border border-dashed border-navy/15 bg-white px-6 py-14 text-center">
          <p className="font-serif text-xl text-navy">
            Certificado sem calibração preenchida
          </p>
          <p className="mt-2 text-sm text-navy/60">
            Preencha e finalize a calibração no GS Campo para liberar a emissão.
          </p>
          <Link
            href={backHref}
            className="mt-6 inline-flex text-sm font-semibold text-navy hover:text-navy-2"
          >
            ← Voltar ao certificado
          </Link>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PrintToolbar
        title={`Certificado ${number} · OS GS ${os.number}`}
        extra={
          <Link
            href={backHref}
            className="rounded-xl border border-navy/15 bg-white px-4 py-2.5 text-sm font-medium text-navy hover:bg-paper"
          >
            Voltar
          </Link>
        }
      />
      <CertificadoImpresso
        data={workbench}
        meta={{
          certificateNumber: number,
          kindLabel: kind,
          osNumber: os.number,
          clientName: os.clientName,
          requester: publicCert?.serviceRequester || "",
          issueDate: issueDateBr(),
        }}
      />
    </div>
  );
}
