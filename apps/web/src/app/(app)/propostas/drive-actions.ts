"use server";

import { getProfile } from "@/lib/auth";
import { saveCampoOsFolderFiles } from "@/lib/campo-data";

export async function saveProposalPdfToDriveAction(input: {
  proposalNumber: string;
  clientName?: string;
  data: string;
}): Promise<{ ok: boolean; error?: string; folderUrl?: string }> {
  const profile = await getProfile();
  if (!profile) return { ok: false, error: "Sessão expirada." };

  const number = String(input.proposalNumber || "")
    .trim()
    .replace(/[\\/:*?"<>|]/g, "-");
  if (!number) return { ok: false, error: "Informe o número da proposta." };
  const data = String(input.data || "").trim();
  if (!data) return { ok: false, error: "PDF vazio." };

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
}
