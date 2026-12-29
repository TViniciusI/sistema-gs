import {
  loadLivroBookCatalogAction,
  loadLivroBookClientAction,
  loadLivroBookEntriesAction,
  loadLivroBookMissingAction,
} from "@/app/(app)/os/[id]/livro/actions";
import type { CertClient } from "@/lib/certificado/context";
import {
  composeCertificate,
  dateBr,
  type EmittedCertificate,
} from "@/lib/certificado/emit";
import {
  certificateHasMeasurementResults,
  jobFromJson,
} from "@/lib/certificado/job";

export type LivroBookCert = EmittedCertificate & { client: CertClient | null };

export type LivroBook = {
  certs: LivroBookCert[];
  /** Números sem medições, que não entram no book. */
  skipped: string[];
  requesterName: string;
  cargos: { name: string; cargo: string }[];
  issuedDate: string;
};

const MISSING_CHUNK = 3;

/** Cada etapa cabe no tempo da função; queda isolada ganha uma 2ª chance. */
async function step<T extends { ok: true }>(
  what: string,
  run: () => Promise<T | { ok: false; error: string }>,
): Promise<T> {
  let reason = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await run();
      if (result.ok) return result;
      reason = result.error;
    } catch {
      reason = "O servidor demorou para responder.";
    }
  }
  throw new Error(`Não deu para carregar ${what}. ${reason}`);
}

export async function loadLivroBook(
  osId: string,
  onProgress: (label: string) => void,
): Promise<LivroBook> {
  onProgress("Lendo as calibrações da OS…");
  const base = await step("as calibrações", () =>
    loadLivroBookEntriesAction(osId),
  );

  const raws = new Map(base.entries.map((entry) => [entry.jobId, entry.raw]));
  const missing = base.entries.filter((e) => !e.raw).map((e) => e.jobId);
  for (let i = 0; i < missing.length; i += MISSING_CHUNK) {
    onProgress(`Lendo calibrações completas… ${i}/${missing.length}`);
    const { raws: found } = await step("as calibrações", () =>
      loadLivroBookMissingAction(missing.slice(i, i + MISSING_CHUNK)),
    );
    for (const [id, raw] of Object.entries(found)) raws.set(id, raw);
  }

  const skipped: string[] = [];
  const filled = base.entries.flatMap((entry) => {
    const raw = raws.get(entry.jobId);
    const job = raw ? jobFromJson(raw) : null;
    if (!job || !certificateHasMeasurementResults(job)) {
      skipped.push(entry.number);
      return [];
    }
    return [{ entry, job }];
  });

  onProgress("Lendo fluidos e equipe…");
  const catalog = await step("fluidos e equipe", loadLivroBookCatalogAction);

  const clients = new Map<string, CertClient | null>();
  const clientKey = (job: (typeof filled)[number]["job"]) =>
    JSON.stringify([job.clientId, job.clientCnpj, job.clientName]);
  for (const { job } of filled) {
    const key = clientKey(job);
    if (clients.has(key)) continue;
    // Certificados do mesmo cliente às vezes têm o nome escrito diferente.
    const same = [...clients.values()].find(
      (client) => client?.id && client.id === job.clientId.trim(),
    );
    if (same) {
      clients.set(key, same);
      continue;
    }
    onProgress("Lendo o cadastro do cliente…");
    const { client } = await step("o cliente", () =>
      loadLivroBookClientAction({
        clientId: job.clientId,
        clientCnpj: job.clientCnpj,
        clientName: job.clientName,
      }),
    );
    clients.set(key, client);
  }

  const certs = filled.map(({ entry, job }): LivroBookCert => {
    const client = clients.get(clientKey(job)) ?? null;
    return {
      ...composeCertificate({
        job,
        slot: entry.slot,
        client,
        fluids: catalog.fluids,
        osTechnicianName: base.osTechnicianName,
        funcoes: base.funcoes,
      }),
      client,
    };
  });

  return {
    certs,
    skipped,
    requesterName:
      certs.map((c) => c.job.serviceRequester.trim()).find(Boolean) ||
      certs.map((c) => c.client?.requester.trim() ?? "").find(Boolean) ||
      "",
    cargos: catalog.cargos,
    issuedDate: dateBr(new Date()),
  };
}
