import { gatePost } from "./gate";

export type DriveUploadFile = {
  name: string;
  folder?: string;
  mime?: string;
  /** Base64 sem prefixo data: */
  data: string;
};

/** Espelha o `saveosfolder` do app (upload para a árvore do Drive GS Campo). */
export async function saveCampoOsFolder(input: {
  osId: string;
  osNumber: string;
  files: DriveUploadFile[];
  conflict?: "replace" | "keep";
}): Promise<{ ok: boolean; error?: string; folderUrl?: string; files?: number }> {
  const osId = String(input.osId || "").trim();
  const osNumber = String(input.osNumber || "").trim();
  if (!osId) return { ok: false, error: "Informe o id da pasta." };
  if (!osNumber) return { ok: false, error: "Informe o número/pasta." };
  if (!input.files.length) return { ok: false, error: "Nenhum arquivo." };

  const payload = await gatePost(
    {
      action: "saveosfolder",
      osId,
      osNumber,
      conflict: input.conflict || "replace",
      files: input.files.map((file) => ({
        name: file.name,
        folder: file.folder || "Anexos",
        mime: file.mime || "",
        data: file.data,
      })),
    },
    { timeoutMs: 120_000 },
  );

  if (!payload) {
    return { ok: false, error: "Sem resposta do Google Drive (gate)." };
  }
  if (payload.ok === true || payload.sent === true) {
    return {
      ok: true,
      folderUrl: String(payload.folderUrl || ""),
      files: Number(payload.files || input.files.length) || input.files.length,
    };
  }
  return {
    ok: false,
    error: String(payload.error || "Falha ao salvar no Google Drive."),
  };
}
