import { PROPOSAL_DOC_CSS } from "./proposal-document-css";

/** Monta HTML autocontido (CSS embutido) para gravar no Drive. */
export function buildProposalExportHtml(documentHtml: string): string {
  const origin =
    typeof window !== "undefined" ? window.location.origin : "";
  const rewritten = documentHtml.replace(
    /(src|href)=["']\/(?!\/)/g,
    `$1="${origin}/`,
  );
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>Proposta GS Soluções</title>
<style>
${PROPOSAL_DOC_CSS}
body { margin: 0; background: #fcfbf8; }
.pp-fmt-li { position: relative; padding-left: 14pt; margin: 0 0 3pt; text-align: justify; }
.pp-fmt-li::before { content: attr(data-bullet); position: absolute; left: 0; top: 0; color: #e0a83a; font-weight: 700; }
.pp-fmt-gap { height: 6pt; }
</style>
</head>
<body>
${rewritten}
</body>
</html>`;
}

export function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary);
}
