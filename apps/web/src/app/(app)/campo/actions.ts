"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import {
  canFillRdoStatus,
  dateInputToIso,
  fetchCampoOrderFresh,
  parseOsRdos,
  saveCampoOrder,
  saveCampoRdo,
} from "@/lib/campo-data";

export type SaveTechRdoState = {
  error?: string;
  ok?: boolean;
};

function clip(value: string, max: number) {
  const trimmed = value.trim();
  return trimmed.length > max ? trimmed.slice(0, max) : trimmed;
}

function normalizeStatus(status: string) {
  return status.trim().toLowerCase().replace(/\s+/g, "");
}

export async function saveTechRdoAction(
  _prev: SaveTechRdoState,
  formData: FormData,
): Promise<SaveTechRdoState> {
  const profile = await getProfile();
  if (!profile) {
    return { error: "Sessão expirada. Entre de novo." };
  }

  const osId = String(formData.get("osId") || "").trim();
  const rdoIdRaw = String(formData.get("rdoId") || "").trim();
  const dateYmd = String(formData.get("date") || "").trim();
  const clockIn = String(formData.get("clockIn") || "").trim();
  const lunchStart = String(formData.get("lunchStart") || "").trim();
  const lunchEnd = String(formData.get("lunchEnd") || "").trim();
  const clockOut = String(formData.get("clockOut") || "").trim();
  const description = clip(String(formData.get("description") || ""), 20000);
  const notes = clip(String(formData.get("notes") || ""), 8000);
  const responsibleName = String(formData.get("responsibleName") || "").trim();
  const signed = String(formData.get("signed") || "") === "1";

  if (!osId) return { error: "OS sem id." };
  if (!dateYmd) return { error: "Informe a data do RDO." };
  if (!description) return { error: "Descreva o serviço realizado." };
  if (!responsibleName) {
    return { error: "Escolha o técnico responsável pela assinatura." };
  }

  const os = await fetchCampoOrderFresh(osId);
  if (!os) return { error: "OS não encontrada." };
  if (!canFillRdoStatus(os.status)) {
    return {
      error:
        "Esta OS não está aberta para preenchimento de RDO (status atual: " +
        os.status +
        ").",
    };
  }

  const existing = parseOsRdos(os);
  const rdoId =
    rdoIdRaw ||
    existing.find((r) => r.date.startsWith(dateYmd))?.id ||
    `rdo-${Date.now()}`;
  const prev = existing.find((r) => r.id === rdoId);
  const nowIso = new Date().toISOString();
  const dateIso = dateInputToIso(dateYmd);
  const signedAt = signed
    ? prev?.signedAt || nowIso
    : "";

  const current = normalizeStatus(os.status);
  const nextStatus =
    current === "rascunho" || current === "comtecnico"
      ? "emAndamento"
      : os.status;

  const result = await saveCampoRdo({
    osId: os.id,
    id: os.id,
    number: os.number,
    status: nextStatus,
    updatedAt: nowIso,
    rdoId,
    date: dateIso,
    clockIn,
    lunchStart,
    lunchEnd,
    clockOut,
    description,
    notes,
    signed: signed ? "1" : "0",
    createdAt: prev ? dateIso : nowIso,
    responsibleName,
    signedAt,
    clientSignedName: prev?.clientSignedName || "",
    clientSignedAt: prev?.clientSignedAt || "",
    signToken: "",
    filesJson: "[]",
    absentJson: "[]",
  });

  if (!result.ok) {
    return { error: result.error || "Não foi possível salvar o RDO." };
  }

  if (nextStatus !== os.status) {
    await saveCampoOrder({
      id: os.id,
      number: os.number,
      status: nextStatus,
      updatedAt: nowIso,
    });
  }

  revalidatePath("/campo");
  revalidatePath(`/campo/os/${os.id}`);
  revalidatePath(`/os/${os.id}`);
  revalidatePath(`/os/${os.id}/rdo`);
  revalidatePath(`/os/${os.id}/documentos`);

  redirect(`/campo/os/${os.id}?saved=1&rdo=${encodeURIComponent(rdoId)}`);
}
