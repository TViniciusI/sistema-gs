import { NextResponse } from "next/server";
import { getProfile } from "@/lib/auth";
import { saveCampoOsFolderFiles } from "@/lib/campo-data/os-folder";

export const runtime = "nodejs";
export const maxDuration = 120;

/** Upload do PDF da proposta — rota HTTP evita React #441 do Server Action. */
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
      proposalNumber?: string;
      clientName?: string;
      data?: string;
    };

    const number = String(body.proposalNumber || "")
      .trim()
      .replace(/[\\/:*?"<>|]/g, "-");
    if (!number) {
      return NextResponse.json(
        { ok: false, error: "Informe o número da proposta." },
        { status: 400 },
      );
    }

    const data = String(body.data || "").replace(/\s/g, "");
    if (!data) {
      return NextResponse.json(
        { ok: false, error: "PDF vazio." },
        { status: 400 },
      );
    }
    if (data.length > 6_000_000) {
      return NextResponse.json(
        {
          ok: false,
          error: "PDF grande demais para enviar. Use Imprimir / salvar PDF.",
        },
        { status: 413 },
      );
    }

    const result = await saveCampoOsFolderFiles({
      osId: `proposta:${number}`,
      osNumber: `Proposta ${number}`,
      conflict: "replace",
      files: [
        {
          name: `Proposta_${number}.pdf`,
          data,
          mime: "application/pdf",
          folder: "Anexos",
        },
      ],
    });

    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.error || "Falha ao salvar no Drive." },
        { status: 502 },
      );
    }

    return NextResponse.json({
      ok: true,
      folderUrl: result.folderUrl || "",
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao salvar no Drive.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
