"use client";

import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";

const MAX_BASE64_CHARS = 4_500_000; // ~3.3 MB binário — cabe no Netlify/Server Action

async function renderRoot(
  root: HTMLElement,
  scale: number,
  quality: number,
): Promise<string> {
  const canvas = await html2canvas(root, {
    scale,
    useCORS: true,
    allowTaint: true,
    backgroundColor: "#fcfbf8",
    logging: false,
    imageTimeout: 15_000,
    windowWidth: Math.max(root.scrollWidth, 900),
  });

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const imgWidth = pageWidth;
  const imgHeight = (canvas.height * imgWidth) / canvas.width;
  const imgData = canvas.toDataURL("image/jpeg", quality);

  let heightLeft = imgHeight;
  let position = 0;
  pdf.addImage(imgData, "JPEG", 0, position, imgWidth, imgHeight);
  heightLeft -= pageHeight;

  while (heightLeft > 1) {
    position = heightLeft - imgHeight;
    pdf.addPage();
    pdf.addImage(imgData, "JPEG", 0, position, imgWidth, imgHeight);
    heightLeft -= pageHeight;
  }

  const dataUri = pdf.output("datauristring");
  const comma = dataUri.indexOf(",");
  return comma >= 0 ? dataUri.slice(comma + 1) : dataUri;
}

/** Gera PDF A4 compacto a partir do DOM da proposta (sem download). */
export async function proposalElementToPdfBase64(
  root: HTMLElement,
): Promise<string> {
  const attempts: Array<{ scale: number; quality: number }> = [
    { scale: 1.35, quality: 0.78 },
    { scale: 1.15, quality: 0.68 },
    { scale: 1, quality: 0.55 },
  ];

  let lastError: unknown = null;
  for (const attempt of attempts) {
    try {
      const data = await renderRoot(root, attempt.scale, attempt.quality);
      if (data.length <= MAX_BASE64_CHARS) return data;
      lastError = new Error(
        `PDF ainda grande (${Math.round(data.length / 1_000_000)} MB).`,
      );
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Não foi possível gerar o PDF da proposta.");
}
