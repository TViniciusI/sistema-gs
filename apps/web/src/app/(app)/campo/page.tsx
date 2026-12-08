import Link from "next/link";
import { PageHeader, Panel } from "@/components/ui";

const CAMPO_URL =
  process.env.NEXT_PUBLIC_CAMPO_URL?.trim() || "https://gs-campo.netlify.app";

/** Versão publicada no monorepo (apps/mobile). O PWA precisa bater com isto. */
const CAMPO_EXPECTED_VERSION = "1.2.105";

export default function CampoPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Campo"
        title="Área do técnico"
        description="RDO, fotos, adesivos e agenda de campo ficam no GS Campo. No escritório você também imprime adesivos pela OS → Adesivos."
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel>
          <h2 className="font-serif text-xl text-navy">Abrir GS Campo</h2>
          <p className="mt-2 text-sm leading-7 text-navy/65">
            No app: Início → <strong>Área do técnico</strong> → abra a OS. Lá
            saem RDO, data do adesivo e “Imprimir etiquetas”. Não use o fluxo
            “Gerar OS” do escritório se quiser os botões de adesivo no aparelho.
          </p>
          <p className="mt-2 text-sm leading-7 text-navy/65">
            Versão esperada do PWA:{" "}
            <strong className="font-medium text-navy">
              {CAMPO_EXPECTED_VERSION}+296
            </strong>
            .
          </p>
          <a
            href={CAMPO_URL}
            target="_blank"
            rel="noreferrer"
            className="mt-5 inline-flex rounded-xl bg-brass px-5 py-3 text-sm font-semibold text-navy hover:bg-brass-2"
          >
            Abrir área do técnico (GS Campo) ↗
          </a>
        </Panel>
        <Panel>
          <h2 className="font-serif text-xl text-navy">No escritório</h2>
          <p className="mt-2 text-sm leading-7 text-navy/65">
            Adesivos com o mesmo layout do app: abra a OS → Certificados →{" "}
            <strong>Adesivos</strong>, ou use o atalho abaixo nas OS.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/os"
              className="inline-flex rounded-xl bg-navy px-5 py-3 text-sm font-semibold text-brass hover:bg-navy-2"
            >
              Ir às ordens de serviço
            </Link>
            <Link
              href="/"
              className="inline-flex rounded-xl border border-navy/15 px-5 py-3 text-sm font-semibold text-navy hover:bg-paper"
            >
              Área de trabalho
            </Link>
          </div>
        </Panel>
      </div>
    </div>
  );
}
