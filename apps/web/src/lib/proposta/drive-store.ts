import { listCampoOsDriveFilesFresh } from "@/lib/campo-data/os-drive";
import {
  readCampoDriveFile,
  saveCampoOsFolderFiles,
} from "@/lib/campo-data/os-folder";
import type { ProposalDraft, ProposalStatus } from "./model";

export const PROPOSAL_DRIVE_ROOT = "Propostas";
export const PROPOSAL_INDEX_NAME = "indice-propostas.json";

export type SavedProposalSummary = {
  id: string;
  number: string;
  revision: string;
  clientId: string;
  clientName: string;
  status: ProposalStatus;
  osNumber: string;
  savedAt: string;
  folder: string;
  jsonName: string;
  pdfName: string;
};

type ProposalIndex = {
  proposals: SavedProposalSummary[];
};

function text(value: unknown) {
  return String(value ?? "").trim();
}

export function safeProposalPart(value: string) {
  return value.trim().replace(/[\\/:*?"<>|]/g, "-").slice(0, 80) || "proposta";
}

export function proposalFolder(draft: Pick<ProposalDraft, "number" | "revision" | "osNumber">) {
  const os = draft.osNumber.trim();
  if (os) return `OS ${safeProposalPart(os)}`;
  return `Aguardando aprovação/${safeProposalPart(draft.number)}-Rev-${safeProposalPart(draft.revision || "00")}`;
}

export function proposalFileStem(draft: Pick<ProposalDraft, "number" | "revision">) {
  return `Proposta_${safeProposalPart(draft.number)}_Rev_${safeProposalPart(draft.revision || "00")}`;
}

async function readDriveText(fileId: string): Promise<string> {
  const file = await readCampoDriveFile(fileId);
  if (!file.ok || !file.bytes) {
    throw new Error(
      file.error || "Não foi possível ler o arquivo da proposta no Drive.",
    );
  }
  const body = file.bytes.toString("utf8");
  if (!body.trim() || body.trim().startsWith("<")) {
    throw new Error("Não foi possível ler o arquivo da proposta no Drive.");
  }
  return body;
}

async function readDriveBase64(fileId: string): Promise<string> {
  const file = await readCampoDriveFile(fileId);
  if (!file.ok || !file.bytes) {
    throw new Error(file.error || "Não foi possível ler o PDF da proposta no Drive.");
  }
  if (file.bytes.length < 20 || file.bytes.subarray(0, 4).toString() !== "%PDF") {
    throw new Error("O PDF da proposta no Drive veio incompleto.");
  }
  return file.bytes.toString("base64");
}

export async function listSavedProposals(): Promise<{
  ok: boolean;
  error?: string;
  folderUrl?: string;
  proposals: SavedProposalSummary[];
}> {
  const listing = await listCampoOsDriveFilesFresh(PROPOSAL_DRIVE_ROOT);
  if (!listing.ok && listing.files.length === 0) {
    return {
      ok: false,
      error: listing.error || "Não foi possível listar as propostas no Drive.",
      proposals: [],
    };
  }
  const jsonFiles = listing.files.filter(
    (file) =>
      file.name.startsWith("Proposta_") &&
      file.name.endsWith(".json") &&
      file.name !== PROPOSAL_INDEX_NAME,
  );
  if (jsonFiles.length === 0) {
    return { ok: true, folderUrl: listing.folderUrl, proposals: [] };
  }
  try {
    const drafts = await Promise.all(
      jsonFiles.map(async (file) => {
        const raw = await readDriveText(file.id);
        const draft = JSON.parse(raw) as ProposalDraft & { deleted?: boolean };
        if (!draft || !text(draft.id) || draft.deleted) return null;
        const pdfName = file.name.replace(/\.json$/i, ".pdf");
        return summaryFromDraft(draft, file.folder, file.name, pdfName);
      }),
    );
    const latest = new Map<string, SavedProposalSummary>();
    for (const item of drafts) {
      if (!item) continue;
      const current = latest.get(item.id);
      if (!current || text(item.savedAt) >= text(current.savedAt)) {
        latest.set(item.id, item);
      }
    }
    return {
      ok: true,
      folderUrl: listing.folderUrl,
      proposals: [...latest.values()].sort((a, b) =>
        text(b.savedAt).localeCompare(text(a.savedAt)),
      ),
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "Não foi possível ler as propostas salvas.",
      folderUrl: listing.folderUrl,
      proposals: [],
    };
  }
}

export async function loadSavedProposal(
  id: string,
): Promise<ProposalDraft | null> {
  const listed = await listSavedProposals();
  const summary = listed.proposals.find((item) => item.id === id);
  if (!summary) return null;
  const listing = await listCampoOsDriveFilesFresh(PROPOSAL_DRIVE_ROOT);
  const file = listing.files.find(
    (item) =>
      item.name === summary.jsonName &&
      (!summary.folder || item.folder === summary.folder || item.path.includes(summary.jsonName)),
  );
  if (!file) return null;
  try {
    const raw = await readDriveText(file.id);
    return JSON.parse(raw) as ProposalDraft;
  } catch {
    return null;
  }
}

function summaryFromDraft(
  draft: ProposalDraft,
  folder: string,
  jsonName: string,
  pdfName: string,
): SavedProposalSummary {
  return {
    id: draft.id,
    number: draft.number,
    revision: draft.revision,
    clientId: draft.clientId,
    clientName: draft.clientName,
    status: draft.status,
    osNumber: draft.osNumber,
    savedAt: draft.savedAt,
    folder,
    jsonName,
    pdfName,
  };
}

export async function saveProposalToDrive(input: {
  draft: ProposalDraft;
  pdfBase64: string;
}): Promise<{ ok: boolean; error?: string; folderUrl?: string; draft?: ProposalDraft }> {
  const draft = { ...input.draft };
  if (!draft.number.trim()) {
    return { ok: false, error: "Informe o número da proposta." };
  }
  if (!draft.id) {
    draft.id = `${safeProposalPart(draft.number)}-${Date.now()}`;
  }
  draft.savedAt = new Date().toISOString();
  if (draft.status === "rascunho") draft.status = "aguardando";

  const folder = proposalFolder(draft);
  const stem = proposalFileStem(draft);
  const jsonName = `${stem}.json`;
  const pdfName = `${stem}.pdf`;
  const json = Buffer.from(JSON.stringify(draft), "utf8").toString("base64");

  const listed = await listSavedProposals();
  const files = [
    {
      name: pdfName,
      data: input.pdfBase64,
      mime: "application/pdf",
      folder,
    },
    {
      name: jsonName,
      data: json,
      mime: "application/json",
      folder,
    },
  ];
  if (listed.ok) {
    const previous = listed.proposals.filter((item) => item.id !== draft.id);
    const nextIndex: ProposalIndex = {
      proposals: [summaryFromDraft(draft, folder, jsonName, pdfName), ...previous],
    };
    files.push({
      name: PROPOSAL_INDEX_NAME,
      data: Buffer.from(JSON.stringify(nextIndex), "utf8").toString("base64"),
      mime: "application/json",
      folder: "Indice/propostas",
    });
  }

  const saved = await saveCampoOsFolderFiles({
    osId: `propostas:${draft.id}`,
    osNumber: PROPOSAL_DRIVE_ROOT,
    conflict: "replace",
    files,
  });

  if (!saved.ok) return { ok: false, error: saved.error };
  return { ok: true, folderUrl: saved.folderUrl, draft };
}

/**
 * Tira a proposta da lista do escritório. Marca todos os JSON desse id,
 * inclusive um arquivo antigo que tenha ficado com o mesmo id.
 */
export async function deleteProposalFromDrive(
  id: string,
): Promise<{ ok: boolean; error?: string }> {
  const proposalId = text(id);
  if (!proposalId) return { ok: false, error: "Proposta sem identificação." };

  const listing = await listCampoOsDriveFilesFresh(PROPOSAL_DRIVE_ROOT);
  const jsonFiles = listing.files.filter(
    (file) =>
      file.name.startsWith("Proposta_") &&
      file.name.endsWith(".json") &&
      file.name !== PROPOSAL_INDEX_NAME,
  );
  const matches: Array<{ folder: string; name: string; draft: ProposalDraft }> = [];
  for (const file of jsonFiles) {
    try {
      const draft = JSON.parse(await readDriveText(file.id)) as ProposalDraft & {
        deleted?: boolean;
      };
      if (text(draft?.id) === proposalId) {
        matches.push({ folder: file.folder, name: file.name, draft });
      }
    } catch {
      /* arquivo ilegível não impede apagar os demais */
    }
  }
  if (matches.length === 0) {
    return { ok: false, error: "Proposta salva não encontrada." };
  }

  const listed = await listSavedProposals();
  const remaining = listed.proposals.filter((item) => item.id !== proposalId);
  const files = matches.map((item) => ({
    name: item.name,
    data: Buffer.from(
      JSON.stringify({
        ...item.draft,
        deleted: true,
        savedAt: new Date().toISOString(),
      }),
      "utf8",
    ).toString("base64"),
    mime: "application/json",
    folder: item.folder,
  }));
  if (listed.ok) {
    files.push({
      name: PROPOSAL_INDEX_NAME,
      data: Buffer.from(JSON.stringify({ proposals: remaining }), "utf8").toString(
        "base64",
      ),
      mime: "application/json",
      folder: "Indice/propostas",
    });
  }

  const saved = await saveCampoOsFolderFiles({
    osId: `propostas:${proposalId}`,
    osNumber: PROPOSAL_DRIVE_ROOT,
    conflict: "replace",
    files,
  });
  if (!saved.ok) {
    return { ok: false, error: saved.error || "Não foi possível apagar a proposta." };
  }
  return { ok: true };
}

/** Depois que a OS nasce, a proposta passa a ficar na pasta dessa OS. */
export async function moveProposalToOsFolder(
  proposalId: string,
  osNumber: string,
): Promise<{ ok: boolean; error?: string }> {
  const draft = await loadSavedProposal(proposalId);
  if (!draft) return { ok: false, error: "Proposta salva não encontrada." };
  const listed = await listSavedProposals();
  const summary = listed.proposals.find((item) => item.id === proposalId);
  if (!summary) return { ok: false, error: "Proposta salva não encontrada." };

  const listing = await listCampoOsDriveFilesFresh(PROPOSAL_DRIVE_ROOT);
  const pdf = listing.files.find(
    (file) => file.name === summary.pdfName && file.folder === summary.folder,
  );
  const next: ProposalDraft = {
    ...draft,
    status: "aprovada",
    osNumber,
    savedAt: new Date().toISOString(),
  };
  const folder = proposalFolder(next);
  const stem = proposalFileStem(next);
  const files = [
    {
      name: `${stem}.json`,
      data: Buffer.from(JSON.stringify(next), "utf8").toString("base64"),
      mime: "application/json",
      folder,
    },
  ];
  if (pdf) {
    files.push({
      name: `${stem}.pdf`,
      data: await readDriveBase64(pdf.id),
      mime: "application/pdf",
      folder,
    });
  }

  const previous = listed.proposals.filter((item) => item.id !== proposalId);
  const saved = await saveCampoOsFolderFiles({
    osId: `propostas:${proposalId}`,
    osNumber: PROPOSAL_DRIVE_ROOT,
    conflict: "replace",
    files: [
      ...files,
      {
        name: PROPOSAL_INDEX_NAME,
        data: Buffer.from(
          JSON.stringify({
            proposals: [
              summaryFromDraft(next, folder, `${stem}.json`, `${stem}.pdf`),
              ...previous,
            ],
          }),
          "utf8",
        ).toString("base64"),
        mime: "application/json",
        folder: "Indice/propostas",
      },
    ],
  });
  if (!saved.ok) return { ok: false, error: saved.error };
  return { ok: true };
}
