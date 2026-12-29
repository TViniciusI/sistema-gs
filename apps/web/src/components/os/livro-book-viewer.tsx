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
import {
  SignedAtProvider,
  SignedPrintButtons,
  useSignedPrint,
} from "@/components/certificados/cert-signature";
import { CertificadoPages } from "@/components/certificados/certificado-pages";
import { CERT_CSS } from "@/components/certificados/cert-css";
import {
  calibrationBundleFileName,
  calibrationBundleKindOrder,
  calibrationBundleKindTitle,
  groupJobsForCertificateBundle,
} from "@/lib/certificado/bundle";
import { GS_COMPANY } from "@/lib/certificado/format";
import { failedCriteria, jobLinearity } from "@/lib/certificado/job";
import { formatBrNumber } from "@/lib/certificado/math";
import { loadLivroBook, type LivroBookCert } from "./livro-book-load";

const PX_PER_PT = 96 / 72;

const BOOK_CSS = `
.gc-book-sheet{position:relative;flex:none;width:595.28pt;height:841.89pt;overflow:hidden;box-shadow:0 6px 28px rgba(0,0,0,.45);-webkit-print-color-adjust:exact;print-color-adjust:exact}
.gc-book-cover{background:#2B2B2B;color:#fff;padding:48pt 56pt;display:flex;flex-direction:column}
.gc-book-cover img{height:48pt;width:auto;display:block;align-self:flex-start}
.gc-book-kicker{font-size:9pt;font-weight:700;color:#F1A93A;letter-spacing:1.8pt;margin-top:auto}
.gc-book-rule{width:52pt;height:3.2pt;background:#E0A83A;margin:14pt 0 18pt}
.gc-book-hero{font-size:36pt;font-weight:700;letter-spacing:1.4pt;line-height:1.05;color:#fff}
.gc-book-hero em{font-style:normal;color:#F1A93A}
.gc-book-label{font-size:8pt;font-weight:700;color:#E0A83A;letter-spacing:1.6pt;margin-top:18pt}
.gc-book-box{display:inline-block;margin-top:6pt;padding:10pt 14pt;border:1.1pt solid #E0A83A;font-size:16pt;font-weight:700;letter-spacing:1.2pt;color:#fff;text-transform:uppercase}
.gc-book-value{margin-top:3pt;font-size:12pt;font-weight:700;color:#fff}
.gc-book-sep{background:#FCFBF8;padding:48pt 56pt;display:flex;flex-direction:column;align-items:stretch}
.gc-book-sep-logo{height:34pt;width:auto;align-self:flex-start}
.gc-book-sep-body{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24pt 0}
.gc-book-sep-kicker{font-size:10pt;font-weight:700;color:#E0A83A;letter-spacing:2pt;text-transform:uppercase}
.gc-book-sep-title{margin-top:14pt;font-size:26pt;font-weight:700;color:#2B2B2B;line-height:1.15}
.gc-book-sep-sub{margin-top:12pt;font-size:12pt;color:#6B6560}
.gc-book-sep-os{margin-top:auto;text-align:center;font-size:10pt;font-weight:700;color:#6B6560}
.gc-book-final .gc-book-label{margin-top:0}
.gc-book-final p{margin:0 0 7pt;font-size:10.5pt;line-height:1.35;color:#fff}
.gc-book-final p b{color:#F1A93A;font-weight:700}
.gc-book-final .gc-book-note{margin-top:22pt;font-size:9.5pt;line-height:1.35;color:#fff;max-width:420pt}
.gc-book .gc-book-block{width:100%}
.gc-book .gc-pages{gap:20px}
.gc-book-check{max-width:720px;margin:0 auto 20px;padding:12px 16px;border:1px solid #E0A83A;border-radius:12px;background:#2B2B2B;color:#fff;font-family:system-ui,sans-serif;font-size:13px;line-height:1.5}
.gc-book-check summary{cursor:pointer;font-weight:600}
.gc-book-check p{margin-top:8px}
.gc-book-check ul{margin:8px 0 0;padding-left:18px;list-style:disc}
.gc-book-check a{color:#F1A93A;text-decoration:underline}
@media print{
  .gc-book-check{display:none!important}
  .gc-book .gc-book-sheet,.gc-book .gc-page{break-after:page;page-break-after:always;box-shadow:none!important;margin:0!important}
  .gc-book .gc-book-block:last-child .gc-page:last-child,
  .gc-book .gc-book-sheet.gc-book-final{break-after:auto!important;page-break-after:auto!important}
  .gc-book .gc-page:last-child{break-after:page!important;page-break-after:always!important}
  .gc-book .gc-book-block:last-child .gc-page:last-child{break-after:auto!important;page-break-after:auto!important}
}
`;

export function LivroBookViewer({
  osId,
  osNumber,
  clientName,
  candidateCount,
}: {
  osId: string;
  osNumber: string;
  clientName: string;
  /** Quantos slots com calibração (só para o rótulo do botão). */
  candidateCount: number;
}) {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [certs, setCerts] = useState<LivroBookCert[]>([]);
  const [requesterName, setRequesterName] = useState("");
  const [issuedDate, setIssuedDate] = useState("");
  const [skipped, setSkipped] = useState<string[]>([]);
  const [progress, setProgress] = useState("");
  const [cargos, setCargos] = useState<{ name: string; cargo: string }[]>([]);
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
        (a, b) => calibrationBundleKindOrder(a) - calibrationBundleKindOrder(b),
      );
      for (const kind of kinds) {
        for (const job of group.byKind.get(kind) ?? []) ids.push(job.id);
      }
    }
    return ids;
  }, [groups]);

  const readyCount = orderedIds.filter((id) => readyIds[id]).length;
  const allReady = orderedIds.length > 0 && readyCount >= orderedIds.length;

  const markReady = useCallback((id: string, ready: boolean) => {
    setReadyIds((prev) =>
      prev[id] === ready ? prev : { ...prev, [id]: ready },
    );
  }, []);

  const outOfLimit = useMemo(
    () =>
      certs
        .map((cert) => ({ cert, failed: failedCriteria(cert.job) }))
        .filter((item) => item.failed.length > 0),
    [certs],
  );

  const { signedAt, print } = useSignedPrint(
    calibrationBundleFileName({ osNumber, requester: requesterName }).replace(
      /\.pdf$/i,
      "",
    ),
  );

  // Sempre relê a planilha: quem ajusta a tolerância e volta aqui precisa ver
  // o book com o valor novo.
  async function openBook() {
    setOpen(true);
    setLoadError(null);
    setReadyIds({});
    setCerts([]);
    setSkipped([]);
    setLoading(true);
    try {
      const book = await loadLivroBook(osId, setProgress);
      setCerts(book.certs);
      setSkipped(book.skipped);
      setRequesterName(book.requesterName);
      setIssuedDate(book.issuedDate);
      setCargos(book.cargos);
      if (book.certs.length === 0) {
        setLoadError(
          "Nenhum certificado com calibração preenchida para montar o book.",
        );
      }
    } catch (error) {
      setLoadError(
        error instanceof Error && error.message
          ? error.message
          : "Falha ao carregar os certificados do book.",
      );
    } finally {
      setLoading(false);
    }
  }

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
  }, [open, mounted, allReady, loading]);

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
        onClick={() => void openBook()}
        disabled={candidateCount === 0}
        className="rounded-xl bg-brass px-4 py-2.5 text-sm font-semibold text-navy hover:bg-brass-2 disabled:opacity-60"
      >
        Gerar book no sistema
        {candidateCount ? ` (${candidateCount})` : ""}
      </button>

      {open
        ? createPortal(
            <div
              className="gc-portal gc-book"
              data-ready={allReady ? "1" : "0"}
            >
              <style>{CERT_CSS + BOOK_CSS}</style>
              <div className="gc-bar">
                <div>
                  <p className="gc-bar-sub">Livro de certificados</p>
                  <p className="gc-bar-title">
                    OS GS {osNumber}
                    {loading
                      ? " · carregando calibrações…"
                      : orderedIds.length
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
                  <SignedPrintButtons
                    disabled={!allReady || loading}
                    onPrint={print}
                  />
                </div>
              </div>
              <div className="gc-scroll" ref={scrollRef}>
                {loading ? (
                  <p className="gc-loading">
                    {progress}
                    <br />
                    Isso pode levar um minuto em OS grandes.
                  </p>
                ) : loadError ? (
                  <div className="gc-loading">
                    <p>{loadError}</p>
                    <button
                      type="button"
                      className="gc-btn gc-btn-gold"
                      style={{ marginTop: 16 }}
                      onClick={() => void openBook()}
                    >
                      Tentar de novo
                    </button>
                  </div>
                ) : (
                  <SignedAtProvider signedAt={signedAt}>
                    {outOfLimit.length > 0 || skipped.length > 0 ? (
                      <div className="gc-book-check">
                        {outOfLimit.length > 0 ? (
                          <details>
                            <summary>
                              {outOfLimit.length} certificado(s) vão sair com
                              &quot;NÃO CONFORME&quot;
                            </summary>
                            <p>
                              O resultado passou da tolerância salva na
                              calibração. Se o cliente aceita outro valor, mude
                              em &quot;Critérios do cliente&quot; no GS Campo e
                              gere o book de novo.
                            </p>
                            <ul>
                              {outOfLimit.map(({ cert, failed }) => (
                                <li key={cert.job.id}>
                                  <a
                                    href={`/calibracao/${encodeURIComponent(cert.job.id)}`}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    {cert.meta.number}
                                  </a>
                                  {": "}
                                  {failed
                                    .map((item) =>
                                      item === "linearidade"
                                        ? `linearidade ${formatBrNumber(jobLinearity(cert.job) ?? 0, 2)}% (tolerância ${formatBrNumber(cert.job.limits.maxLinearityPct, 2)}%)`
                                        : item,
                                    )
                                    .join(", ")}
                                </li>
                              ))}
                            </ul>
                          </details>
                        ) : null}
                        {skipped.length > 0 ? (
                          <p>
                            Fora do book, sem medições: {skipped.join(", ")}
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                    <div style={{ zoom: scale }} className="gc-pages">
                      <section className="gc-book-sheet gc-book-cover">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src="/cert/logo_gold_hd.png" alt="GS Soluções" />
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
                            <p className="gc-book-label">SOLICITANTE</p>
                            <div className="gc-book-box">{requesterName}</div>
                          </>
                        ) : null}
                        <div style={{ flex: 1 }} />
                        {clientName.trim() ? (
                          <>
                            <p className="gc-book-label">CONTRATANTE</p>
                            <p className="gc-book-value">{clientName}</p>
                          </>
                        ) : null}
                        {osNumber.trim() ? (
                          <>
                            <p className="gc-book-label">ORDEM DE SERVIÇO</p>
                            <p className="gc-book-value">{osNumber}</p>
                          </>
                        ) : null}
                        <p className="gc-book-label">DATA DE EMISSÃO</p>
                        <p className="gc-book-value">{issuedDate}</p>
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
                                <p className="gc-book-sep-title">
                                  {group.location}
                                </p>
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
                                      <p className="gc-book-sep-os">
                                        OS {osNumber}
                                      </p>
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
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src="/cert/logo_gold_hd.png" alt="GS Soluções" />
                        <div style={{ flex: 1 }} />
                        <p className="gc-book-label">INFORMAÇÕES</p>
                        <div className="gc-book-rule" />
                        <p>
                          <b>Empresa:</b> GS Soluções Técnicas
                        </p>
                        <p>
                          <b>CNPJ:</b> {GS_COMPANY.cnpj}
                        </p>
                        <p>
                          <b>E-mail:</b> {GS_COMPANY.email}
                        </p>
                        <p>
                          <b>Telefone:</b> {GS_COMPANY.phone}
                        </p>
                        <p>
                          <b>Site:</b> {GS_COMPANY.site.replace(/\/$/, "")}
                        </p>
                        <p className="gc-book-note">
                          Este certificado apresenta os resultados da calibração
                          realizada nas condições especificadas neste documento.
                          Os resultados são válidos exclusivamente para o
                          instrumento identificado neste certificado e nas
                          condições em que o serviço foi executado.
                        </p>
                        <div style={{ flex: 1 }} />
                        <p className="gc-book-value">Emitido em {issuedDate}</p>
                      </section>
                    </div>
                  </SignedAtProvider>
                )}
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
