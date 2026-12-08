"use server";

import { revalidatePath } from "next/cache";
import { getProfile } from "@/lib/auth";
import { getCampoOrder, saveCampoOsFolderFiles } from "@/lib/campo-data";

export async function uploadOsAttachmentAction(input: {
  osId: string;
  name: string;
  mime?: string;
  data: string;
  folder?: "Anexos" | "Fotos";
}): Promise<{ ok: boolean; error?: string; folderUrl?: string }> {
  const profile = await getProfile();
  if (!profile) return { ok: false, error: "Sessão expirada." };

  const osId = String(input.osId || "").trim();
  if (!osId) return { ok: false, error: "OS sem id." };
  const data = String(input.data || "").trim();
  if (!data) return { ok: false, error: "Arquivo vazio." };
  const name = String(input.name || "").trim() || "anexo.bin";

  const os = await getCampoOrder(osId);
  if (!os) return { ok: false, error: "OS não encontrada." };

  const result = await saveCampoOsFolderFiles({
    osId: os.id,
    osNumber: os.number,
    files: [
      {
        name,
        data,
        mime: input.mime || "",
        folder: input.folder || "Anexos",
      },
    ],
  });

  if (result.ok) {
    revalidatePath(`/campo/os/${os.id}`);
    revalidatePath(`/os/${os.id}`);
    revalidatePath(`/os/${os.id}/documentos`);
  }
  return result;
}
