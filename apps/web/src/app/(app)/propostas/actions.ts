"use server";

import { saveCampoOsFolder } from "@/lib/campo-data/drive-save";

export async function savePropostaToDriveAction(input: {
  proposalNumber: string;
  clientName: string;
  htmlBase64: string;
  jsonBase64: string;
}): Promise<{ ok: boolean; error?: string; folderUrl?: string }> {
  try {
    const number = String(input.proposalNumber || "")
      .trim()
      .replace(/[\\/:*?"<>|]/g, "-")
      .slice(0, 60);
    const client = String(input.clientName || "Cliente")
      .trim()
      .replace(/[\\/:*?"<>|]/g, "-")
      .slice(0, 40);
    if (!number) return { ok: false, error: "Informe o número da proposta." };
    if (!input.htmlBase64?.trim()) {
      return { ok: false, error: "Documento da proposta vazio." };
    }

    const folderKey = `Proposta ${number}`;
    const safeName = `Proposta_${number}_${client || "cliente"}`.replace(
      /\s+/g,
      "_",
    );
    const result = await saveCampoOsFolder({
      osId: `proposta-${number}`,
      osNumber: folderKey,
      conflict: "replace",
      files: [
        {
          name: `${safeName}.html`,
          folder: "Propostas/PDF",
          mime: "text/html;charset=utf-8",
          data: input.htmlBase64,
        },
        {
          name: `${safeName}.json`,
          folder: "Propostas/PDF",
          mime: "application/json",
          data: input.jsonBase64,
        },
      ],
    });

    if (!result.ok) {
      return { ok: false, error: result.error || "Falha ao salvar no Drive." };
    }
    return { ok: true, folderUrl: result.folderUrl };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao salvar no Drive.";
    return { ok: false, error: message };
  }
}
