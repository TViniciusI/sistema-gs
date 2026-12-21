import { NextResponse } from "next/server";
import { getProfile } from "@/lib/auth";
import {
  deleteProposalFromDrive,
  saveProposalToDrive,
} from "@/lib/proposta/drive-store";
import type { ProposalDraft } from "@/lib/proposta/model";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(request: Request) {
  try {
    const profile = await getProfile();
    if (!profile) {
      return NextResponse.json(
        { ok: false, error: "Sessão expirada. Entre de novo." },
        { status: 401 },
      );
    }

    const body = (await request.json()) as {
      draft?: ProposalDraft;
      pdfBase64?: string;
    };
    const draft = body.draft;
    const pdfBase64 = String(body.pdfBase64 || "").replace(/\s/g, "");
    if (!draft || typeof draft !== "object") {
      return NextResponse.json(
        { ok: false, error: "Proposta ausente." },
        { status: 400 },
      );
    }
    if (!pdfBase64) {
      return NextResponse.json(
        { ok: false, error: "PDF vazio." },
        { status: 400 },
      );
    }
    if (pdfBase64.length > 6_000_000) {
      return NextResponse.json(
        {
          ok: false,
          error: "PDF grande demais para enviar. Use Imprimir / salvar PDF.",
        },
        { status: 413 },
      );
    }

    const result = await saveProposalToDrive({ draft, pdfBase64 });
    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.error || "Falha ao salvar no Drive." },
        { status: 502 },
      );
    }
    return NextResponse.json({
      ok: true,
      folderUrl: result.folderUrl || "",
      draft: result.draft,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao salvar no Drive.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const profile = await getProfile();
    if (!profile) {
      return NextResponse.json(
        { ok: false, error: "Sessão expirada. Entre de novo." },
        { status: 401 },
      );
    }
    const body = (await request.json()) as { id?: string };
    const result = await deleteProposalFromDrive(String(body.id || ""));
    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.error || "Não foi possível apagar a proposta." },
        { status: 502 },
      );
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Não foi possível apagar a proposta.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
