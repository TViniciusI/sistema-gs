"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { CertificadoPages } from "@/components/certificados/certificado-pages";
import { CERT_CSS } from "@/components/certificados/cert-css";
import type { CertificateMeta } from "@/components/certificados/cert-types";
import type { CertClient } from "@/lib/certificado/context";
import {
  calibrationBundleFileName,
  calibrationBundleKindOrder,
  calibrationBundleKindTitle,
  groupJobsForCertificateBundle,
} from "@/lib/certificado/bundle";
import { GS_COMPANY } from "@/lib/certificado/format";
import type { CalibrationJob } from "@/lib/certificado/job";

const PX_PER_PT = 96 / 72;

const BOOK_CSS = `
.gc-book-sheet{position:relative;flex:none;width:595.28pt;height:841.89pt;overflow:hidden;box-shadow:0 6px 28px rgba(0,0,0,.45);-webkit-print-color-adjust:exact;print-color-adjust:exact}
.gc-book-cover{position:relative;background:#2B2B2B;color:#fff;padding:40pt 168pt 44pt 84pt;display:flex;flex-direction:column;align-items:flex-start;box-sizing:border-box}
.gc-book-cover-strip{position:absolute;top:0;bottom:0;background-repeat:no-repeat;background-size:100% 100%;pointer-events:none}
.gc-book-cover-strip-l{left:0;width:12%;background-image:url("/cert/cover_left.jpg")}
.gc-book-cover-strip-r{right:0;width:26%;background-image:url("/cert/cover_right.jpg")}
.gc-book-cover-logo{position:relative;z-index:1;height:48pt;width:auto;max-width:180pt;display:block;object-fit:contain;align-self:flex-start;flex:none}
.gc-book-cover-body{position:relative;z-index:1;display:flex;flex-direction:column;align-items:flex-start;flex:1;width:100%;min-height:0}
.gc-book-kicker{font-size:9pt;font-weight:700;color:#F1A93A;letter-spacing:1.8pt;margin:0}
.gc-book-rule{width:52pt;height:3.2pt;background:#E0A83A;margin:14pt 0 18pt;flex:none}
.gc-book-hero{margin:0;font-size:36pt;font-weight:700;letter-spacing:1.4pt;line-height:1.05;color:#fff}
.gc-book-hero em{font-style:normal;color:#F1A93A}
.gc-book-label{font-size:8pt;font-weight:700;color:#E0A83A;letter-spacing:1.6pt;margin:0}
.gc-book-label-gap{margin-top:22pt}
.gc-book-meta{margin-top:12pt}
.gc-book-meta:first-of-type{margin-top:0}
.gc-book-box{display:inline-block;margin-top:6pt;padding:10pt 14pt;border:1.1pt solid #E0A83A;font-size:16pt;font-weight:700;letter-spacing:1.2pt;color:#fff;text-transform:uppercase}
.gc-book-value{margin:3pt 0 0;font-size:12pt;font-weight:700;color:#fff}
.gc-book-spacer{flex:1 1 auto;min-height:12pt;width:100%}
.gc-book-spacer-sm{flex:2 1 auto;min-height:18pt;width:100%}
.gc-book-spacer-lg{flex:3 1 auto;min-height:24pt;width:100%}
.gc-book-sep{background:#FCFBF8;padding:48pt 56pt;display:flex;flex-direction:column;align-items:stretch}
.gc-book-sep-logo{height:34pt;width:auto;max-width:160pt;object-fit:contain;align-self:flex-start}
.gc-book-sep-body{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24pt 0}
.gc-book-sep-kicker{font-size:10pt;font-weight:700;color:#E0A83A;letter-spacing:2pt;text-transform:uppercase}
.gc-book-sep-title{margin-top:14pt;font-size:26pt;font-weight:700;color:#2B2B2B;line-height:1.15}
.gc-book-sep-sub{margin-top:12pt;font-size:12pt;color:#6B6560}
.gc-book-sep-os{margin-top:auto;text-align:center;font-size:10pt;font-weight:700;color:#6B6560}
.gc-book-final .gc-book-cover-logo{height:42pt}
.gc-book-final-title{font-size:9pt;font-weight:700;color:#F1A93A;letter-spacing:2.4pt;margin:0}
.gc-book-final-rule{width:44pt;height:2.4pt;background:#E0A83A;margin:10pt 0 18pt;flex:none}
.gc-book-final-row{margin:0 0 7pt;font-size:10.5pt;line-height:1.35;color:#fff}
.gc-book-final-row b{color:#F1A93A;font-weight:700}
.gc-book-final-note{margin:22pt 0 0;font-size:9.5pt;line-height:1.35;color:#fff;max-width:420pt}
.gc-book-final-line{width:120pt;height:1.2pt;background:#E0A83A;margin:28pt auto 0;align-self:center}
.gc-book-final-issued{margin:0;font-size:10pt;font-weight:400;color:#F1A93A}
.gc-book .gc-book-block{width:100%}
.gc-book .gc-pages{gap:20px}
@media print{
  .gc-book .gc-book-sheet,.gc-book .gc-page{break-after:page;page-break-after:always;box-shadow:none!important;margin:0!important}
  .gc-book .gc-book-block:last-child .gc-page:last-child,
  .gc-book .gc-book-sheet.gc-book-final{break-after:auto!important;page-break-after:auto!important}
  .gc-book .gc-page:last-child{break-after:page!important;page-break-after:always!important}
  .gc-book .gc-book-block:last-child .gc-page:last-child{break-after:auto!important;page-break-after:auto!important}
}
`;

export type LivroBookCert = {
  job: CalibrationJob;
  client: CertClient | null;
  meta: CertificateMeta;
};

export function LivroBookViewer({
  osId,
  osNumber,
  clientName,
  requesterName,
  issuedDate,
  certs,
  cargos,
}: {
  osId: string;
  osNumber: string;
  clientName: string;
  requesterName: string;
  issuedDate: string;
  certs: LivroBookCert[];
  cargos: { name: string; cargo: string }[];
}) {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const [open, setOpen] = useState(false);
  const [readyIds, setReadyIds] = useState<Record<string, boolean>>({});
  const [scale, setScale] = useState(1);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const groups = useMemo(
    () => groupJobsForCertificateBundle(certs.map((c) => c.job)),
    [certs],
  );

  const certById = useMemo(() => {
    const map = new Map<string, LivroBookCert>();
    for (const cert of certs) map.set(cert.job.id, cert);
    return map;
  }, [certs]);

  const orderedIds = useMemo(() => {
    const ids: string[] = [];
    for (const group of groups) {
      const kinds = [...group.byKind.keys()].sort(
        (a, b) =>
          calibrationBundleKindOrder(a) - calibrationBundleKindOrder(b),
      );
      for (const kind of kinds) {
        for (const job of group.byKind.get(kind) ?? []) ids.push(job.id);
      }
    }
    return ids;
  }, [groups]);

  const readyCount = orderedIds.filter((id) => readyIds[id]).length;
  const allReady =
    orderedIds.length > 0 && readyCount >= orderedIds.length;

  const markReady = useCallback((id: string, ready: boolean) => {
    setReadyIds((prev) =>
      prev[id] === ready ? prev : { ...prev, [id]: ready },
    );
  }, []);

  useEffect(() => {
    if (!open || !mounted) return;
    const prev = document.title;
    document.title = calibrationBundleFileName({
      osNumber,
      requester: requesterName,
    }).replace(/\.pdf$/i, "");
    return () => {
      document.title = prev;
    };
  }, [open, mounted, osNumber, requesterName]);

  useEffect(() => {
    if (!open || !mounted) return;
    const el = scrollRef.current;
    if (!el) return;
    const fit = () => {
      const pagePx = 595.28 * PX_PER_PT;
      setScale(Math.min(1, Math.max(0.28, (el.clientWidth - 24) / pagePx)));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open, mounted, allReady]);

  if (!mounted) {
    return (
      <button
        type="button"
        disabled
        className="rounded-xl bg-brass px-4 py-2.5 text-sm font-semibold text-navy opacity-60"
      >
        Gerar book no sistema
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setReadyIds({});
          setOpen(true);
        }}
        disabled={certs.length === 0}
        className="rounded-xl bg-brass px-4 py-2.5 text-sm font-semibold text-navy hover:bg-brass-2 disabled:opacity-60"
      >
        Gerar book no sistema
        {certs.length ? ` (${certs.length})` : ""}
      </button>

      {open
        ? createPortal(
            <div className="gc-portal gc-book" data-ready={allReady ? "1" : "0"}>
              <style>{CERT_CSS + BOOK_CSS}</style>
              <div className="gc-bar">
                <div>
                  <p className="gc-bar-sub">Livro de certificados</p>
                  <p className="gc-bar-title">
                    OS GS {osNumber}
                    {orderedIds.length
                      ? ` · ${readyCount}/${orderedIds.length} certificados prontos`
                      : ""}
                  </p>
                </div>
                <div className="gc-bar-actions">
                  <Link className="gc-btn" href={`/os/${osId}/livro`}>
                    Voltar
                  </Link>
                  <button
                    type="button"
                    className="gc-btn"
                    onClick={() => setOpen(false)}
                  >
                    Fechar
                  </button>
                  <button
                    type="button"
                    className="gc-btn gc-btn-gold"
                    onClick={() => window.print()}
                    disabled={!allReady}
                  >
                    Imprimir / salvar PDF
                  </button>
                </div>
              </div>
              <div className="gc-scroll" ref={scrollRef}>
                <div style={{ zoom: scale }} className="gc-pages">
                  <section className="gc-book-sheet gc-book-cover">
                    <div
                      className="gc-book-cover-strip gc-book-cover-strip-l"
                      aria-hidden
                    />
                    <div
                      className="gc-book-cover-strip gc-book-cover-strip-r"
                      aria-hidden
                    />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      className="gc-book-cover-logo"
                      src="/cert/logo_gold_cover_hd.png"
                      alt="GS Soluções"
                    />
                    <div className="gc-book-cover-body">
                      <div className="gc-book-spacer-sm" />
                      <p className="gc-book-kicker">
                        BOOK DE CERTIFICADO DE CALIBRAÇÃO
                      </p>
                      <div className="gc-book-rule" />
                      <p className="gc-book-hero">CERTIFICADO</p>
                      <p className="gc-book-hero">DE</p>
                      <p className="gc-book-hero">
                        <em>CALIBRAÇÃO</em>
                      </p>
                      {requesterName.trim() ? (
                        <>
                          <p className="gc-book-label gc-book-label-gap">
                            SOLICITANTE
                          </p>
                          <div className="gc-book-box">{requesterName}</div>
                        </>
                      ) : null}
                      <div className="gc-book-spacer-lg" />
                      {clientName.trim() ? (
                        <div className="gc-book-meta">
                          <p className="gc-book-label">CONTRATANTE</p>
                          <p className="gc-book-value">{clientName}</p>
                        </div>
                      ) : null}
                      {osNumber.trim() ? (
                        <div className="gc-book-meta">
                          <p className="gc-book-label">ORDEM DE SERVIÇO</p>
                          <p className="gc-book-value">{osNumber}</p>
                        </div>
                      ) : null}
                      <div className="gc-book-meta">
                        <p className="gc-book-label">DATA DE EMISSÃO</p>
                        <p className="gc-book-value">{issuedDate}</p>
                      </div>
                    </div>
                  </section>

                  {groups.map((group) => {
                    const kinds = [...group.byKind.keys()].sort(
                      (a, b) =>
                        calibrationBundleKindOrder(a) -
                        calibrationBundleKindOrder(b),
                    );
                    return (
                      <div key={group.location}>
                        <section className="gc-book-sheet gc-book-sep">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            className="gc-book-sep-logo"
                            src="/cert/logo_gold_hd.png"
                            alt=""
                          />
                          <div className="gc-book-sep-body">
                            <p className="gc-book-sep-kicker">
                              Local da instalação
                            </p>
                            <p className="gc-book-sep-title">{group.location}</p>
                          </div>
                          {osNumber ? (
                            <p className="gc-book-sep-os">OS {osNumber}</p>
                          ) : null}
                        </section>

                        {kinds.map((kind) => {
                          const jobs = group.byKind.get(kind) ?? [];
                          return (
                            <div key={`${group.location}-${kind}`}>
                              <section className="gc-book-sheet gc-book-sep">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  className="gc-book-sep-logo"
                                  src="/cert/logo_gold_hd.png"
                                  alt=""
                                />
                                <div className="gc-book-sep-body">
                                  <p className="gc-book-sep-kicker">
                                    Tipo de calibração
                                  </p>
                                  <p className="gc-book-sep-title">
                                    {calibrationBundleKindTitle(kind)}
                                  </p>
                                  <p className="gc-book-sep-sub">
                                    {group.location}
                                  </p>
                                </div>
                                {osNumber ? (
                                  <p className="gc-book-sep-os">OS {osNumber}</p>
                                ) : null}
                              </section>

                              {jobs.map((job) => {
                                const entry = certById.get(job.id);
                                if (!entry) return null;
                                return (
                                  <CertificadoPages
                                    key={job.id}
                                    idPrefix={`${job.id}-`}
                                    job={entry.job}
                                    client={entry.client}
                                    meta={entry.meta}
                                    cargos={cargos}
                                    onReady={(ready) =>
                                      markReady(job.id, ready)
                                    }
                                  />
                                );
                              })}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}

                  <section className="gc-book-sheet gc-book-cover gc-book-final">
                    <div
                      className="gc-book-cover-strip gc-book-cover-strip-l"
                      aria-hidden
                    />
                    <div
                      className="gc-book-cover-strip gc-book-cover-strip-r"
                      aria-hidden
                    />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      className="gc-book-cover-logo"
                      src="/cert/logo_gold_cover_hd.png"
                      alt="GS Soluções"
                    />
                    <div className="gc-book-cover-body">
                      <div className="gc-book-spacer-sm" />
                      <p className="gc-book-final-title">INFORMAÇÕES</p>
                      <div className="gc-book-final-rule" />
                      <p className="gc-book-final-row">
                        <b>Empresa:</b> GS SOLUÇÕES
                      </p>
                      <p className="gc-book-final-row">
                        <b>CNPJ:</b> {GS_COMPANY.cnpj}
                      </p>
                      <p className="gc-book-final-row">
                        <b>E-mail:</b> {GS_COMPANY.email}
                      </p>
                      <p className="gc-book-final-row">
                        <b>Telefone:</b> {GS_COMPANY.phone}
                      </p>
                      <p className="gc-book-final-row">
                        <b>Site:</b> {GS_COMPANY.site.replace(/\/$/, "")}
                      </p>
                      <p className="gc-book-final-note">
                        Este certificado apresenta os resultados da calibração
                        realizada nas condições especificadas neste documento. Os
                        resultados são válidos exclusivamente para o instrumento
                        identificado neste certificado e nas condições em que o
                        serviço foi executado.
                      </p>
                      <div className="gc-book-final-line" aria-hidden />
                      <div className="gc-book-spacer-sm" />
                      <p className="gc-book-final-issued">
                        Emitido em {issuedDate}
                      </p>
                    </div>
                  </section>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
