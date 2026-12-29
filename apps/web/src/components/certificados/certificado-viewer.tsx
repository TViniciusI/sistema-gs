"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { CertClient } from "@/lib/certificado/context";
import type { CalibrationJob } from "@/lib/certificado/job";
import { CERT_CSS } from "./cert-css";
import type { CertificateMeta } from "./cert-types";
import { CertificadoPages } from "./certificado-pages";
import {
  SignedAtProvider,
  SignedPrintButtons,
  useSignedPrint,
} from "./cert-signature";

const PX_PER_PT = 96 / 72;

function layoutFor(kind: CalibrationJob["kind"]): "comfort" | "compact" {
  return kind === "volumetric" || kind === "volumetricInverted"
    ? "comfort"
    : "compact";
}

export type CertificadoViewerProps = {
  job: CalibrationJob;
  client: CertClient | null;
  meta: CertificateMeta;
  cargos: { name: string; cargo: string }[];
  backHref: string;
};

export function CertificadoViewer({
  job,
  client,
  meta,
  cargos,
  backHref,
}: CertificadoViewerProps) {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const [ready, setReady] = useState(false);
  const { signedAt, print } = useSignedPrint(
    `Certificado_${meta.number || "GS"}`,
  );
  const [scale, setScale] = useState(1);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const prev = document.title;
    document.title = `Certificado_${meta.number || "GS"}`;
    return () => {
      document.title = prev;
    };
  }, [meta.number]);

  useEffect(() => {
    if (!mounted) return;
    const el = scrollRef.current;
    if (!el) return;
    const fit = () => {
      const pagePx = 595.28 * PX_PER_PT;
      setScale(Math.min(1, Math.max(0.3, (el.clientWidth - 24) / pagePx)));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mounted, ready]);

  if (!mounted) return null;

  return createPortal(
    <div
      className={`gc-portal gc-lay-${layoutFor(job.kind)}`}
      data-ready={ready ? "1" : "0"}
    >
      <style>{CERT_CSS}</style>
      <div className="gc-bar">
        <div>
          <p className="gc-bar-sub">Certificado de calibração</p>
          <p className="gc-bar-title">{meta.number}</p>
        </div>
        <div className="gc-bar-actions">
          <Link className="gc-btn" href={backHref}>
            Voltar
          </Link>
          <SignedPrintButtons disabled={!ready} onPrint={print} />
        </div>
      </div>
      <div className="gc-scroll" ref={scrollRef}>
        <div style={{ zoom: scale }}>
          <SignedAtProvider signedAt={signedAt}>
            <CertificadoPages
              job={job}
              client={client}
              meta={meta}
              cargos={cargos}
              onReady={setReady}
            />
          </SignedAtProvider>
        </div>
      </div>
    </div>,
    document.body,
  );
}
