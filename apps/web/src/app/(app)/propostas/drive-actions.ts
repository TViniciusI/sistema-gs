"use server";

import { getProfile } from "@/lib/auth";
import { saveCampoOsFolderFiles } from "@/lib/campo-data/os-folder";

export async function saveProposalPdfToDriveAction(input: {
  proposalNumber: string;
  clientName?: string;
  data: string;
}): Promise<{ ok: boolean; error?: string; folderUrl?: string }> {
  try {
    const profile = await getProfile();
    if (!profile) return { ok: false, error: "Sessão expirada. Entre de novo." };

    const number = String(input.proposalNumber || "")
      .trim()
      .replace(/[\\/:*?"<>|]/g, "-");
    if (!number) return { ok: false, error: "Informe o número da proposta." };

    const data = String(input.data || "").replace(/\s/g, "");
    if (!data) return { ok: false, error: "PDF vazio." };
    if (data.length > 6_000_000) {
      return {
        ok: false,
        error: "PDF grande demais para enviar. Use Imprimir / salvar PDF.",
      };
    }

    const safeName = `Proposta_${number}.pdf`;
    const folderKey = `Proposta ${number}`;

    const result = await saveCampoOsFolderFiles({
      osId: `proposta:${number}`,
      osNumber: folderKey,
      conflict: "replace",
      files: [
        {
          name: safeName,
          data,
          mime: "application/pdf",
          folder: "Anexos",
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
    // Não deixa o Server Action estourar como React #441 no browser.
    if (/body|size|payload|too large|413|entity/i.test(message)) {
      return {
        ok: false,
        error: "PDF grande demais para o servidor. Use Imprimir ou tente de novo.",
      };
    }
    return { ok: false, error: message };
  }
}
