"use client";

import { useEffect, useState } from "react";
import { loadOsDriveListingAction } from "@/app/(app)/os/drive-actions";
import type { CampoOsDriveListing } from "@/lib/campo-data";
import { OsDrivePanel } from "./os-drive-panel";

export function LazyOsDrivePanel({
  osNumber,
  focus = "all",
  variant = "full",
  docsHref,
}: {
  osNumber: string;
  focus?: "all" | "rdo" | "certificates" | "book";
  variant?: "full" | "summary";
  docsHref?: string;
}) {
  const [listing, setListing] = useState<CampoOsDriveListing | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let dead = false;
    void loadOsDriveListingAction(osNumber)
      .then((value) => {
        if (!dead) {
          setListing(value);
          setError(null);
        }
      })
      .catch(() => {
        if (!dead) setError("Não deu para listar o Google Drive agora.");
      });
    return () => {
      dead = true;
    };
  }, [osNumber]);

  if (error) {
    return (
      <div className="rounded-2xl border border-dashed border-navy/15 bg-white px-4 py-6 text-sm text-navy/55">
        {error}
      </div>
    );
  }

  if (!listing) {
    return (
      <div className="rounded-2xl border border-navy/10 bg-white px-4 py-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brass">
          Google Drive
        </p>
        <p className="mt-2 text-sm text-navy/55">
          Carregando arquivos da OS em segundo plano…
        </p>
      </div>
    );
  }

  return (
    <OsDrivePanel
      listing={listing}
      focus={focus}
      variant={variant}
      docsHref={docsHref}
    />
  );
}
