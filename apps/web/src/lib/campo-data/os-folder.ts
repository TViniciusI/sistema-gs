import { bumpCampoCache, CAMPO_TAGS } from "./cache";
import { gatePost } from "./gate";

export type OsFolderFileInput = {
  name: string;
  data: string;
  mime?: string;
  folder?: string;
};

/** Mesmo contrato do app: `action=saveosfolder` com arquivos base64. */
export async function saveCampoOsFolderFiles(input: {
  osId: string;
  osNumber: string;
  files: OsFolderFileInput[];
  conflict?: "replace" | "skip";
}): Promise<{ ok: boolean; error?: string; folderUrl?: string; files?: number }> {
  const osId = String(input.osId || "").trim();
  const osNumber = String(input.osNumber || "").trim();
  if (!osId || !osNumber) {
    return { ok: false, error: "Pasta sem identificação." };
  }
  if (!input.files.length) {
    return { ok: false, error: "Nenhum arquivo para enviar." };
  }

  const payload = await gatePost(
    {
      action: "saveosfolder",
      osId,
      osNumber,
      conflict: input.conflict || "replace",
      files: input.files.map((file) => ({
        name: file.name,
        data: file.data,
        mime: file.mime || "",
        folder: file.folder || "Anexos",
      })),
    },
    { timeoutMs: 120_000 },
  );

  if (!payload) {
    return { ok: false, error: "Sem resposta do gate (rede/Apps Script)." };
  }
  if (payload.ok !== true) {
    return {
      ok: false,
      error: String(payload.error || "Falha ao salvar no Drive."),
    };
  }

  try {
    bumpCampoCache(CAMPO_TAGS.osDrive, CAMPO_TAGS.drive);
  } catch {
    // Cache bump não pode derrubar o upload.
  }
  return {
    ok: true,
    folderUrl: String(payload.folderUrl || payload.message || ""),
    files: Number(payload.files || input.files.length) || input.files.length,
  };
}

/** Lê um arquivo da pasta do escritório pelo gate. O download público pede login. */
export async function readCampoDriveFile(fileId: string): Promise<{
  ok: boolean;
  error?: string;
  name?: string;
  mimeType?: string;
  bytes?: Buffer;
}> {
  const id = String(fileId || "").trim();
  if (!id) return { ok: false, error: "Arquivo sem id." };
  const payload = await gatePost(
    { action: "getdrivefile", fileId: id },
    { timeoutMs: 60_000 },
  );
  if (!payload) {
    return { ok: false, error: "Sem resposta do gate ao ler o Drive." };
  }
  if (payload.ok !== true) {
    const error = String(payload.error || "Não foi possível ler o arquivo no Drive.");
    if (/a[cç][aã]o inv[aá]lida/i.test(error)) {
      return {
        ok: false,
        error:
          "A proposta foi gravada no Drive. Para abrir a mesma lista em outro computador, atualize o script do Google Drive do escritório.",
      };
    }
    return { ok: false, error };
  }
  const data = String(payload.data || "").replace(/\s/g, "");
  if (!data) return { ok: false, error: "Arquivo vazio no Drive." };
  return {
    ok: true,
    name: String(payload.name || ""),
    mimeType: String(payload.mimeType || ""),
    bytes: Buffer.from(data, "base64"),
  };
}
