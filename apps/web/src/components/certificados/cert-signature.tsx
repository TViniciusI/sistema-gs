"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { GS_COMPANY } from "@/lib/certificado/format";

/** Hora da assinatura eletrônica; `null` = certificado sem assinatura. */
const SignedAtContext = createContext<Date | null>(null);

function signatureStamp(when: Date): string {
  const label = when.toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  return `${label.replace(",", "")} -03:00`;
}

/**
 * O carimbo ocupa o mesmo espaço da linha de assinatura, então trocar entre
 * assinado e sem assinatura não repagina o certificado (nem o book inteiro).
 */
export function SignatureBlock({
  name,
  role,
  narrow = false,
}: {
  name: string;
  role: string;
  narrow?: boolean;
}) {
  const signedAt = useContext(SignedAtContext);
  const who = name.trim();
  const signed = signedAt !== null && who !== "" && who !== "—";
  return (
    <div className={signed ? "gc-sig gc-sig-signed" : "gc-sig"}>
      <div
        className="gc-sig-line"
        style={{ width: narrow ? "180pt" : "240pt" }}
      />
      <p className="gc-sig-name">{name}</p>
      <p className="gc-sig-role">{role}</p>
      {signed ? (
        <div className="gc-esig">
          <p>
            <b>Assinado eletronicamente por:</b>
          </p>
          <p className="gc-esig-name">{who}</p>
          <p>Cargo: {role.replace(/^Cargo:\s*/i, "")}</p>
          <p>Data: {signatureStamp(signedAt)}</p>
          <p>GS SOLUÇÕES LTDA. CNPJ: {GS_COMPANY.cnpj}</p>
        </div>
      ) : null}
    </div>
  );
}

/** Estado da assinatura + impressão, igual à escolha do app. */
export function useSignedPrint(fileName: string) {
  const [signedAt, setSignedAt] = useState<Date | null>(null);

  function print(signed: boolean) {
    flushSync(() => setSignedAt(signed ? new Date() : null));
    // O navegador usa o título como nome do PDF.
    const previous = document.title;
    document.title = signed ? `${fileName}_assinado` : fileName;
    window.addEventListener(
      "afterprint",
      () => {
        document.title = previous;
      },
      { once: true },
    );
    window.print();
  }

  return { signedAt, print };
}

export function SignedAtProvider({
  signedAt,
  children,
}: {
  signedAt: Date | null;
  children: ReactNode;
}) {
  return (
    <SignedAtContext.Provider value={signedAt}>
      {children}
    </SignedAtContext.Provider>
  );
}

export function SignedPrintButtons({
  disabled,
  onPrint,
}: {
  disabled: boolean;
  onPrint: (signed: boolean) => void;
}) {
  return (
    <>
      <button
        type="button"
        className="gc-btn"
        onClick={() => onPrint(false)}
        disabled={disabled}
      >
        Baixar sem assinatura
      </button>
      <button
        type="button"
        className="gc-btn gc-btn-gold"
        onClick={() => onPrint(true)}
        disabled={disabled}
      >
        Baixar assinado
      </button>
    </>
  );
}
