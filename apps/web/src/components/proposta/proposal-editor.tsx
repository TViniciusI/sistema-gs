"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type ReactNode,
} from "react";
import {
  draftFromSeed,
  newRowId,
  normalizeProposalDraft,
} from "@/lib/proposta/draft";
import {
  CONNECTIONS_LABELS,
  SERVICE_MODE_LABELS,
  formatBrl,
  formatBrlInput,
  hasPrices,
  itemTotal,
  nextProposalRevision,
  proposalSubtotal,
  proposalTotal,
  serviceText,
  type ConnectionsMode,
  type ProposalCounts,
  type ProposalDraft,
  type ProposalItem,
  type ProposalSystemRow,
  type ServiceMode,
} from "@/lib/proposta/model";
import {
  clearLocalProposalDraft,
  newProposalDraftKey,
  readLocalProposalDraft,
  savedProposalDraftKey,
  writeLocalProposalDraft,
} from "@/lib/proposta/local-draft";
import {
  forgetSavedProposal,
  rememberSavedProposal,
} from "@/lib/proposta/local-saved";
import { proposalElementToPdfBase64 } from "@/lib/proposta/pdf-drive";
import { AD_HOC_CLIENT_ID, type ProposalSeed } from "@/lib/proposta/seed";
import { ProposalDocument } from "./proposal-document";

const APPROVAL_PREFIX = "gs-proposta-aprovacao:v1:";

export type ExistingOsLite = {
  id: string;
  number: string;
  status: string;
};

const inputClass =
  "w-full rounded-xl border border-navy/10 bg-white px-3 py-2 text-sm text-navy outline-none focus:border-brass";
const labelClass =
  "mb-1 block text-[11px] font-semibold uppercase tracking-[0.16em] text-navy/50";

function CompactEdit({
  title,
  preview,
  onEdit,
}: {
  title: string;
  preview: string;
  onEdit: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onEdit}
      className="w-full rounded-2xl border border-navy/10 bg-white px-3 py-2.5 text-left hover:border-brass/40"
    >
      <span className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-brass">
        {title}
      </span>
      <span className="mt-1 line-clamp-2 block text-sm text-navy/70">
        {preview || "Clique para editar"}
      </span>
    </button>
  );
}

function Card({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-navy/10 bg-white p-5 shadow-[0_10px_28px_rgba(12,31,51,0.04)]">
      <div className="mb-4">
        <h2 className="font-serif text-xl text-navy">{title}</h2>
        {hint ? <p className="mt-1 text-xs text-navy/50">{hint}</p> : null}
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={className}>
      <span className={labelClass}>{label}</span>
      {children}
    </label>
  );
}

function Grid({ children }: { children: ReactNode }) {
  return <div className="grid gap-3 sm:grid-cols-2">{children}</div>;
}

function TextInput({
  value,
  onChange,
  onBlur,
  placeholder,
  type = "text",
  inputMode,
  list,
}: {
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  type?: string;
  inputMode?: "decimal" | "numeric" | "text";
  list?: string;
}) {
  return (
    <input
      className={inputClass}
      type={type}
      inputMode={inputMode}
      list={list}
      value={value}
      placeholder={placeholder}
      onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
      onBlur={onBlur}
    />
  );
}

function MoneyInput({
  value,
  onChange,
  placeholder = "0,00",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <TextInput
      value={value}
      inputMode="decimal"
      placeholder={placeholder}
      onChange={(raw) => onChange(formatBrlInput(raw))}
      onBlur={() => {
        if (!value.trim()) return;
        onChange(formatBrlInput(value, true));
      }}
    />
  );
}

function TextArea({
  value,
  onChange,
  rows = 3,
}: {
  value: string;
  onChange: (value: string) => void;
  rows?: number;
}) {
  return (
    <textarea
      className={inputClass}
      rows={rows}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

function SmallButton({
  children,
  onClick,
  tone = "light",
}: {
  children: ReactNode;
  onClick: () => void;
  tone?: "light" | "danger";
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide",
        tone === "danger"
          ? "border-red-200 text-red-700 hover:bg-red-50"
          : "border-navy/15 bg-paper text-navy hover:border-brass/40",
      ].join(" ")}
    >
      {children}
    </button>
  );
}

function loadSaved(
  seed: ProposalSeed,
  proposalId: string,
): ProposalDraft | null {
  try {
    const key = proposalId
      ? savedProposalDraftKey(seed.clientId, proposalId)
      : newProposalDraftKey(seed.clientId);
    const parsed = readLocalProposalDraft(key);
    if (!parsed || parsed.clientId !== seed.clientId || !Array.isArray(parsed.items)) {
      return null;
    }
    if (proposalId && parsed.id && parsed.id !== proposalId) return null;
    const draft = normalizeProposalDraft(parsed, seed);
    return {
      ...draft,
      items: (draft.items || []).map((item) => ({
        ...item,
        unitValue: item.unitValue?.trim()
          ? formatBrlInput(item.unitValue, true)
          : "",
      })),
      discount: draft.discount?.trim()
        ? formatBrlInput(draft.discount, true)
        : draft.discount || "",
    };
  } catch {
    return null;
  }
}

type Tab = "dados" | "previa";

const subscribeNothing = () => () => {};

function textEditValue(
  draft: ProposalDraft,
  target:
    | { type: "scope" }
    | { type: "notes" }
    | { type: "truck" }
    | { type: "service"; id: string },
): string {
  if (target.type === "scope") return draft.scope;
  if (target.type === "notes") return draft.notes;
  if (target.type === "truck") return draft.truckResponsibility;
  return draft.services.find((service) => service.id === target.id)?.text || "";
}

function loadAlreadyApproved(clientId: string): boolean {
  try {
    return window.localStorage.getItem(APPROVAL_PREFIX + clientId) === "1";
  } catch {
    return false;
  }
}

/** O rascunho mora no navegador: só monta o editor depois da hidratação. */
export function ProposalEditor({
  seed,
  existingOrders = [],
  initialDraft = null,
  askRevision = false,
  fresh = false,
}: {
  seed: ProposalSeed;
  existingOrders?: ExistingOsLite[];
  initialDraft?: ProposalDraft | null;
  askRevision?: boolean;
  fresh?: boolean;
}) {
  const mounted = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
  if (!mounted) {
    return (
      <div className="rounded-3xl border border-navy/10 bg-white px-4 py-14 text-center text-sm text-muted">
        Carregando proposta…
      </div>
    );
  }
  return (
    <ProposalEditorInner
      seed={seed}
      existingOrders={existingOrders}
      initialDraft={initialDraft}
      askRevision={askRevision}
      fresh={fresh}
    />
  );
}

function ProposalEditorInner({
  seed,
  existingOrders,
  initialDraft,
  askRevision,
  fresh,
}: {
  seed: ProposalSeed;
  existingOrders: ExistingOsLite[];
  initialDraft: ProposalDraft | null;
  askRevision: boolean;
  fresh: boolean;
}) {
  const router = useRouter();
  const proposalId = initialDraft?.id || "";
  const draftKey = proposalId
    ? savedProposalDraftKey(seed.clientId, proposalId)
    : newProposalDraftKey(seed.clientId);
  const [saved] = useState(() => {
    if (fresh) {
      clearLocalProposalDraft(newProposalDraftKey(seed.clientId));
      return null;
    }
    const local = loadSaved(seed, proposalId);
    if (proposalId && local) return local;
    return initialDraft
      ? normalizeProposalDraft(initialDraft, seed)
      : local;
  });
  const [draft, setDraft] = useState<ProposalDraft>(
    () => saved ?? draftFromSeed(seed),
  );
  const [restored, setRestored] = useState(saved !== null);
  const [revisionChoice, setRevisionChoice] = useState(askRevision);
  const [driveBusy, setDriveBusy] = useState(false);
  const [driveError, setDriveError] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const recoveredLocal = Boolean(
    proposalId &&
      saved &&
      initialDraft &&
      JSON.stringify({
        systems: saved.systems,
        notes: saved.notes,
        scope: saved.scope,
        number: saved.number,
      }) !==
        JSON.stringify({
          systems: initialDraft.systems,
          notes: initialDraft.notes,
          scope: initialDraft.scope,
          number: initialDraft.number,
        }),
  );
  const [editBlock, setEditBlock] = useState<null | {
    title: string;
    fields: Array<{ key: keyof ProposalDraft; label: string; rows?: number }>;
  }>(null);
  const [textEdit, setTextEdit] = useState<null | {
    title: string;
    target:
      | { type: "scope" }
      | { type: "notes" }
      | { type: "truck" }
      | { type: "service"; id: string };
  }>(null);
  const [tab, setTab] = useState<Tab>("dados");
  const [alreadyApproved, setAlreadyApproved] = useState(() =>
    loadAlreadyApproved(seed.clientId),
  );

  useEffect(() => {
    writeLocalProposalDraft(draftKey, draft);
  }, [draft, draftKey]);

  const patch = (changes: Partial<ProposalDraft>) =>
    setDraft((current) => ({ ...current, ...changes }));

  const setCounts = (key: keyof ProposalCounts, raw: string) => {
    const value = Math.max(0, Math.floor(Number(raw) || 0));
    setDraft((current) => {
      const counts = { ...current.counts, [key]: value };
      return {
        ...current,
        counts,
        services: current.services.map((service) =>
          service.text === serviceText(service.id, current.counts)
            ? { ...service, text: serviceText(service.id, counts) }
            : service,
        ),
      };
    });
  };

  const setServiceMode = (id: string, mode: ServiceMode) =>
    setDraft((current) => ({
      ...current,
      services: current.services.map((service) =>
        service.id === id ? { ...service, mode } : service,
      ),
    }));

  const setServiceText = (id: string, text: string) =>
    setDraft((current) => ({
      ...current,
      services: current.services.map((service) =>
        service.id === id ? { ...service, text } : service,
      ),
    }));

  const patchSystem = (id: string, changes: Partial<ProposalSystemRow>) =>
    setDraft((current) => ({
      ...current,
      systems: current.systems.map((row) =>
        row.id === id ? { ...row, ...changes } : row,
      ),
    }));

  const patchItem = (id: string, changes: Partial<ProposalItem>) =>
    setDraft((current) => ({
      ...current,
      items: current.items.map((item) =>
        item.id === id ? { ...item, ...changes } : item,
      ),
    }));

  const patchPayment = (index: number, value: string) =>
    setDraft((current) => ({
      ...current,
      payments: current.payments.map((payment, i) =>
        i === index ? value : payment,
      ),
    }));

  const subtotal = useMemo(() => proposalSubtotal(draft), [draft]);
  const total = useMemo(() => proposalTotal(draft), [draft]);

  const resetFromClient = () => {
    if (
      !window.confirm(
        "Refazer a proposta com os dados do cadastro do cliente? O que você editou será perdido.",
      )
    ) {
      return;
    }
    clearLocalProposalDraft(draftKey);
    setDraft(draftFromSeed(seed));
    setRestored(false);
  };

  const osQuery = () =>
    new URLSearchParams({
      proposta: draft.number,
      ...(draft.id ? { propostaId: draft.id } : {}),
      ...(seed.clientId === AD_HOC_CLIENT_ID
        ? { nome: draft.clientName, cnpj: draft.cnpj }
        : { cliente: seed.clientId }),
    }).toString();

  const markAlreadyApproved = () => {
    try {
      window.localStorage.setItem(APPROVAL_PREFIX + seed.clientId, "1");
    } catch {
      /* segue na tela mesmo sem gravar o aviso */
    }
    setAlreadyApproved(true);
  };

  const approve = () => {
    if (!draft.id) {
      window.alert("Salve a proposta no Drive antes de gerar a OS.");
      return;
    }
    if (
      !window.confirm(
        "O cliente aprovou esta proposta? Na próxima tela você informa os sistemas e as calibrações da OS.",
      )
    ) {
      return;
    }
    markAlreadyApproved();
    router.push(`/os/nova?${osQuery()}`);
  };

  const approveWithoutNewOs = () => {
    if (
      !window.confirm(
        "O cliente já aprovou e a OS já existe (ou já foi aberta)? Marcamos a proposta como aprovada e você continua a revisão aqui — sem gerar outra OS.",
      )
    ) {
      return;
    }
    markAlreadyApproved();
  };

  const print = () => {
    window.print();
  };

  const deleteProposal = async () => {
    if (!draft.id) return;
    if (
      !window.confirm(
        `Apagar a proposta ${draft.number || ""}? Ela sai da lista e deixa de abrir para revisão.`,
      )
    ) {
      return;
    }
    setDriveError("");
    setDeleteBusy(true);
    try {
      const res = await fetch("/api/propostas/drive", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: draft.id }),
      });
      const payload = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !payload.ok) {
        setDriveError(payload.error || "Não foi possível apagar a proposta.");
        return;
      }
      forgetSavedProposal(draft.id);
      clearLocalProposalDraft(draftKey);
      router.push("/propostas");
      router.refresh();
    } catch (error) {
      setDriveError(
        error instanceof Error
          ? error.message
          : "Não foi possível apagar a proposta.",
      );
    } finally {
      setDeleteBusy(false);
    }
  };

  const saveToDrive = async () => {
    setDriveError("");
    setDriveBusy(true);
    try {
      setTab("previa");
      await new Promise((resolve) => window.setTimeout(resolve, 700));
      const root = document.getElementById("proposal-document");
      if (!root) {
        setDriveError("Abra a prévia do documento e tente de novo.");
        return;
      }
      const pdfBase64 = await proposalElementToPdfBase64(root);
      const res = await fetch("/api/propostas/drive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draft, pdfBase64 }),
      });
      const payload = (await res.json()) as {
        ok?: boolean;
        error?: string;
        draft?: ProposalDraft;
      };
      if (!res.ok || !payload.ok) {
        setDriveError(payload.error || "Não foi possível salvar no Drive.");
        return;
      }
      if (payload.draft) rememberSavedProposal(payload.draft);
      clearLocalProposalDraft(draftKey);
      clearLocalProposalDraft(newProposalDraftKey(seed.clientId));
      router.push("/propostas");
      router.refresh();
    } catch (error) {
      setDriveError(
        error instanceof Error
          ? error.message
          : "Não foi possível salvar no Drive.",
      );
    } finally {
      setDriveBusy(false);
    }
  };

  return (
    <div>
      {revisionChoice ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-navy/40 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-5 shadow-xl">
            <p className="font-serif text-xl text-navy">Abrir proposta salva</p>
            <p className="mt-2 text-sm text-navy/65">
              A revisão atual é {draft.revision || "00"}. Editar sem revisar
              mantém esse número. Revisar passa para{" "}
              {nextProposalRevision(draft.revision || "00")}.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                className="rounded-xl border border-navy/15 px-4 py-2 text-sm font-semibold text-navy"
                onClick={() => setRevisionChoice(false)}
              >
                Editar sem revisar
              </button>
              <button
                type="button"
                className="rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-brass"
                onClick={() => {
                  setDraft((current) => ({
                    ...current,
                    revision: nextProposalRevision(current.revision || "00"),
                    status: "rascunho",
                  }));
                  setRevisionChoice(false);
                }}
              >
                Revisar
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {editBlock ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-navy/40 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="font-serif text-xl text-navy">{editBlock.title}</p>
              <button
                type="button"
                className="rounded-xl bg-navy px-3 py-2 text-sm font-semibold text-brass"
                onClick={() => setEditBlock(null)}
              >
                Fechar
              </button>
            </div>
            <div className="space-y-3">
              {editBlock.fields.map((field) => (
                <Field key={String(field.key)} label={field.label}>
                  {field.rows ? (
                    <TextArea
                      rows={field.rows}
                      value={String(draft[field.key] ?? "")}
                      onChange={(value) =>
                        patch({ [field.key]: value } as Partial<ProposalDraft>)
                      }
                    />
                  ) : (
                    <TextInput
                      value={String(draft[field.key] ?? "")}
                      onChange={(value) =>
                        patch({ [field.key]: value } as Partial<ProposalDraft>)
                      }
                    />
                  )}
                </Field>
              ))}
            </div>
          </div>
        </div>
      ) : null}
      {textEdit ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-navy/40 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="font-serif text-xl text-navy">{textEdit.title}</p>
              <button
                type="button"
                className="rounded-xl bg-navy px-3 py-2 text-sm font-semibold text-brass"
                onClick={() => setTextEdit(null)}
              >
                Fechar
              </button>
            </div>
            <TextArea
              rows={10}
              value={textEditValue(draft, textEdit.target)}
              onChange={(value) => {
                if (textEdit.target.type === "scope") patch({ scope: value });
                else if (textEdit.target.type === "notes") patch({ notes: value });
                else if (textEdit.target.type === "truck") {
                  patch({ truckResponsibility: value });
                } else {
                  setServiceText(textEdit.target.id, value);
                }
              }}
            />
          </div>
        </div>
      ) : null}
      {driveError ? (
        <p className="no-print mb-3 rounded-2xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
          {driveError}
        </p>
      ) : null}
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/propostas"
          className="text-sm text-navy/60 hover:text-navy"
        >
          ← Propostas
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <SmallButton onClick={resetFromClient}>
            Refazer com dados do cliente
          </SmallButton>
          <button
            type="button"
            onClick={print}
            className="rounded-xl border border-navy/15 bg-white px-4 py-2.5 text-sm font-semibold text-navy hover:bg-paper"
          >
            Imprimir / salvar PDF
          </button>
          <button
            type="button"
            onClick={() => void saveToDrive()}
            disabled={driveBusy || deleteBusy}
            className="rounded-xl bg-brass px-4 py-2.5 text-sm font-semibold text-navy hover:bg-brass-2 disabled:opacity-60"
          >
            {driveBusy ? "Salvando no Drive…" : "Salvar no Drive"}
          </button>
          {draft.id ? (
            <button
              type="button"
              onClick={() => void deleteProposal()}
              disabled={driveBusy || deleteBusy}
              className="rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
            >
              {deleteBusy ? "Apagando…" : "Apagar proposta"}
            </button>
          ) : null}
        </div>
      </div>

      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-navy/10 bg-white px-4 py-3">
        <div className="min-w-[16rem] flex-1">
          <p className="text-sm font-semibold text-navy">
            Aprovação do cliente
          </p>
          <p className="text-xs text-navy/55">
            {alreadyApproved
              ? "Cliente já aprovou. A proposta continua aberta para revisão — não geramos outra OS automaticamente."
              : "Envie a proposta ao cliente. Depois da aprovação, gere a OS — ou marque que já estava aprovada, se a OS já existir."}
          </p>
          {alreadyApproved && existingOrders.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {existingOrders.slice(0, 4).map((os) => (
                <Link
                  key={os.id}
                  href={`/os/${encodeURIComponent(os.id)}`}
                  className="rounded-lg border border-navy/15 bg-paper px-2.5 py-1 text-xs font-medium text-navy hover:border-brass/40"
                >
                  OS GS {os.number}
                  {os.status ? ` · ${os.status}` : ""}
                </Link>
              ))}
            </div>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={approveWithoutNewOs}
            className="rounded-xl border border-navy/15 bg-white px-4 py-2.5 text-sm font-semibold text-navy hover:bg-paper"
          >
            {alreadyApproved
              ? "Já aprovado — revisão em andamento"
              : "Já aprovado — OS já existente"}
          </button>
          <button
            type="button"
            onClick={approve}
            className="rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-brass hover:bg-navy-2"
          >
            Cliente aprovou — gerar OS
          </button>
        </div>
      </div>

      <div className="no-print mb-5 flex flex-wrap items-center gap-3">
        <div className="flex rounded-xl border border-navy/10 bg-white p-1">
          {(
            [
              ["dados", "Dados da proposta"],
              ["previa", "Prévia do documento"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setTab(value)}
              className={[
                "rounded-lg px-3.5 py-2 text-sm font-medium transition",
                tab === value
                  ? "bg-navy text-brass"
                  : "text-navy/65 hover:text-navy",
              ].join(" ")}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="text-xs text-navy/50">
          {recoveredLocal
            ? "Edições que ainda não tinham sido salvas no Drive foram recuperadas."
            : restored
              ? "Proposta aberta para edição."
              : "Começa com um sistema. Inclua outro só se o serviço precisar."}{" "}
          Salvar no Drive grava a proposta e volta para a lista.
        </p>
      </div>

      <div
        className={
          tab === "dados" ? "no-print grid gap-4 xl:grid-cols-2" : "hidden"
        }
        data-testid="proposal-form"
      >
        <div className="space-y-4">
          <Card title="Identificação">
            <Grid>
              <Field label="Nº da proposta">
                <TextInput
                  value={draft.number}
                  onChange={(number) => patch({ number })}
                />
              </Field>
              <Field label="Revisão">
                <TextInput
                  value={draft.revision}
                  onChange={(revision) => patch({ revision })}
                />
              </Field>
              <Field label="Data da emissão">
                <TextInput
                  type="date"
                  value={draft.issueDate}
                  onChange={(issueDate) => patch({ issueDate })}
                />
              </Field>
              <Field label="Validade até">
                <TextInput
                  type="date"
                  value={draft.validUntil}
                  onChange={(validUntil) => patch({ validUntil })}
                />
              </Field>
            </Grid>
            <p className="text-xs text-navy/50">
              A OS só é criada depois que o cliente aprovar a proposta.
            </p>
          </Card>

          <Card title="Cliente" hint="Vem do cadastro do cliente.">
            <Field label="Cliente">
              <TextInput
                value={draft.clientName}
                onChange={(clientName) => patch({ clientName })}
              />
            </Field>
            <Grid>
              <Field label="CNPJ">
                <TextInput
                  value={draft.cnpj}
                  onChange={(cnpj) => patch({ cnpj })}
                />
              </Field>
              <Field label="Local / Base">
                <TextInput
                  value={draft.site}
                  onChange={(site) => patch({ site })}
                />
              </Field>
              <Field label="Solicitante">
                <TextInput
                  value={draft.requester}
                  onChange={(requester) => patch({ requester })}
                />
              </Field>
              <Field label="Telefone">
                <TextInput
                  value={draft.phone}
                  onChange={(phone) => patch({ phone })}
                />
              </Field>
            </Grid>
            <Field label="E-mail">
              <TextInput
                value={draft.email}
                onChange={(email) => patch({ email })}
              />
            </Field>
            <Field label="Endereço">
              <TextInput
                value={draft.address}
                onChange={(address) => patch({ address })}
              />
            </Field>
          </Card>

          <Card title="Objeto e escopo">
            <CompactEdit
              title="Objeto e escopo"
              preview={draft.scope}
              onEdit={() =>
                setTextEdit({ title: "Objeto e escopo", target: { type: "scope" } })
              }
            />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(
                [
                  ["meters", "Medidores"],
                  ["pt100", "PT100"],
                  ["meshes", "Malhas"],
                  ["densimeters", "Densímetros"],
                ] as const
              ).map(([key, label]) => (
                <Field key={key} label={label}>
                  <input
                    className={inputClass}
                    type="number"
                    min={0}
                    value={draft.counts[key]}
                    onChange={(e) => setCounts(key, e.target.value)}
                  />
                </Field>
              ))}
            </div>
          </Card>

          <Card
            title="Metodologia de execução"
            hint="Escolha o que entra como incluso, opcional ou fora da proposta."
          >
            {draft.services.map((service) => (
              <div
                key={service.id}
                className="rounded-2xl border border-navy/10 bg-paper/60 p-3"
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-navy">
                    {service.title}
                  </p>
                  <select
                    className="rounded-lg border border-navy/10 bg-white px-2 py-1.5 text-sm"
                    value={service.mode}
                    aria-label={`Modo de ${service.title}`}
                    onChange={(e) =>
                      setServiceMode(service.id, e.target.value as ServiceMode)
                    }
                  >
                    {(Object.keys(SERVICE_MODE_LABELS) as ServiceMode[]).map(
                      (mode) => (
                        <option key={mode} value={mode}>
                          {SERVICE_MODE_LABELS[mode]}
                        </option>
                      ),
                    )}
                  </select>
                </div>
                {service.mode !== "off" ? (
                  <CompactEdit
                    title="Descrição"
                    preview={service.text}
                    onEdit={() =>
                      setTextEdit({
                        title: service.title,
                        target: { type: "service", id: service.id },
                      })
                    }
                  />
                ) : null}
              </div>
            ))}
          </Card>
        </div>

        <div className="space-y-4">
          <Card
            title="Sistemas e produtos"
            hint="As opções do campo Sistema vêm do cadastro deste cliente. O nome vem do sistema, não da TAG. Produto ou componente pode ser densidade, temperatura ou outro. O nome da medição também é preenchido pelo escritório."
          >
            {draft.systems.length === 0 ? (
              <p className="text-sm text-navy/50">
                Nenhum medidor encontrado no cadastro do cliente.
              </p>
            ) : null}
            <datalist id="proposal-system-names">
              {[
                ...new Set(
                  seed.client.systems
                    .map((system) => system.label)
                    .filter(Boolean),
                ),
              ].map((label) => (
                <option key={label} value={label} />
              ))}
            </datalist>
            {draft.systems.map((row) => (
              <div
                key={row.id}
                className="grid gap-2 rounded-2xl border border-navy/10 bg-paper/60 p-3 sm:grid-cols-[1fr_1fr_70px]"
              >
                <Field label="Sistema">
                  <TextInput
                    value={row.system}
                    list="proposal-system-names"
                    placeholder="Nome do sistema"
                    onChange={(system) => patchSystem(row.id, { system })}
                  />
                </Field>
                <Field label="Produto / componente">
                  <TextInput
                    value={row.product}
                    placeholder="Densidade, temperatura ou outro"
                    onChange={(product) => patchSystem(row.id, { product })}
                  />
                </Field>
                <Field label="Qtd.">
                  <input
                    className={inputClass}
                    type="number"
                    min={1}
                    value={row.quantity}
                    onChange={(e) =>
                      patchSystem(row.id, {
                        quantity: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                  />
                </Field>
                <Field label="Nome" className="sm:col-span-2">
                  <TextInput
                    value={row.measureName || ""}
                    placeholder="Densidade, temperatura ou outro componente"
                    onChange={(measureName) =>
                      patchSystem(row.id, { measureName })
                    }
                  />
                </Field>
                <Field
                  label={(row.measureName || "").trim() || "Valor"}
                  className="sm:col-span-2"
                >
                  <TextInput
                    value={row.flow}
                    placeholder="Valor, se houver"
                    onChange={(flow) => patchSystem(row.id, { flow })}
                  />
                </Field>
                <div className="flex items-end">
                  <SmallButton
                    tone="danger"
                    onClick={() =>
                      setDraft((current) => ({
                        ...current,
                        systems: current.systems.filter((s) => s.id !== row.id),
                      }))
                    }
                  >
                    Remover
                  </SmallButton>
                </div>
              </div>
            ))}
            <SmallButton
              onClick={() =>
                setDraft((current) => ({
                  ...current,
                  systems: [
                    ...current.systems,
                    {
                      id: newRowId("sys"),
                      system: "",
                      product: "",
                      quantity: 1,
                      measureName: "",
                      flow: "",
                    },
                  ],
                }))
              }
            >
              + Sistema
            </SmallButton>
          </Card>

          <Card title="Informações adicionais">
            <CompactEdit
              title="Observação extra (opcional)"
              preview={draft.notes}
              onEdit={() =>
                setTextEdit({
                  title: "Observação extra",
                  target: { type: "notes" },
                })
              }
            />
            <Grid>
              <Field label="Entrega do certificado (dias úteis)">
                <TextInput
                  value={draft.deliveryDays}
                  inputMode="numeric"
                  onChange={(deliveryDays) => patch({ deliveryDays })}
                />
              </Field>
              <Field label="Conexões de processo">
                <select
                  className={inputClass}
                  value={draft.connections}
                  onChange={(e) =>
                    patch({ connections: e.target.value as ConnectionsMode })
                  }
                >
                  {(Object.keys(CONNECTIONS_LABELS) as ConnectionsMode[]).map(
                    (mode) => (
                      <option key={mode} value={mode}>
                        {CONNECTIONS_LABELS[mode]}
                      </option>
                    ),
                  )}
                </select>
              </Field>
            </Grid>
            <CompactEdit
              title="Caminhões tanque (responsabilidade)"
              preview={draft.truckResponsibility}
              onEdit={() =>
                setTextEdit({
                  title: "Caminhões tanque",
                  target: { type: "truck" },
                })
              }
            />
          </Card>

          <Card
            title="Investimento"
            hint="Quantidade e valores ficam em branco: o escritório informa."
          >
            {draft.items.map((item) => (
              <div
                key={item.id}
                className="grid gap-2 rounded-2xl border border-navy/10 bg-paper/60 p-3 sm:grid-cols-[1fr_80px_100px_120px]"
              >
                <Field label="Descrição" className="sm:col-span-4">
                  <TextInput
                    value={item.description}
                    onChange={(description) =>
                      patchItem(item.id, { description })
                    }
                  />
                </Field>
                <Field label="Qtd.">
                  <TextInput
                    value={item.quantity}
                    inputMode="decimal"
                    onChange={(quantity) => patchItem(item.id, { quantity })}
                  />
                </Field>
                <Field label="Unidade">
                  <TextInput
                    value={item.unit}
                    onChange={(unit) => patchItem(item.id, { unit })}
                  />
                </Field>
                <Field label="Valor unit. (R$)">
                  <MoneyInput
                    value={item.unitValue}
                    onChange={(unitValue) => patchItem(item.id, { unitValue })}
                  />
                </Field>
                <div>
                  <span className={labelClass}>Total</span>
                  <p className="py-2 text-sm font-semibold text-navy">
                    {itemTotal(item) > 0 ? formatBrl(itemTotal(item)) : "—"}
                  </p>
                </div>
                <div className="sm:col-span-4">
                  <SmallButton
                    tone="danger"
                    onClick={() =>
                      setDraft((current) => ({
                        ...current,
                        items: current.items.filter((i) => i.id !== item.id),
                      }))
                    }
                  >
                    Remover item
                  </SmallButton>
                </div>
              </div>
            ))}
            <SmallButton
              onClick={() =>
                setDraft((current) => ({
                  ...current,
                  items: [
                    ...current.items,
                    {
                      id: newRowId("item"),
                      description: "",
                      quantity: "",
                      unit: "UN.",
                      unitValue: "",
                    },
                  ],
                }))
              }
            >
              + Item
            </SmallButton>
            <Grid>
              <Field label="Desconto (R$)">
                <MoneyInput
                  value={draft.discount}
                  onChange={(discount) => patch({ discount })}
                />
              </Field>
              <Field label="Impostos">
                <TextInput
                  value={draft.taxes}
                  onChange={(taxes) => patch({ taxes })}
                />
              </Field>
            </Grid>
            <div
              className="rounded-2xl bg-navy px-4 py-3 text-paper"
              data-testid="proposal-total"
            >
              <p className="text-[11px] uppercase tracking-[0.2em] text-brass">
                Valor total da proposta
              </p>
              <p className="mt-1 font-serif text-2xl">
                {hasPrices(draft) ? formatBrl(total) : "—"}
              </p>
              {hasPrices(draft) ? (
                <p className="text-xs text-paper/60">
                  Serviço {formatBrl(subtotal)}
                </p>
              ) : null}
            </div>
          </Card>

          <Card title="Condições de pagamento">
            {draft.payments.map((payment, index) => (
              <div key={index} className="flex items-end gap-2">
                <Field label={`Opção ${index + 1}`} className="flex-1">
                  <TextInput
                    value={payment}
                    onChange={(value) => patchPayment(index, value)}
                  />
                </Field>
                <SmallButton
                  tone="danger"
                  onClick={() =>
                    setDraft((current) => ({
                      ...current,
                      payments: current.payments.filter((_, i) => i !== index),
                    }))
                  }
                >
                  Remover
                </SmallButton>
              </div>
            ))}
            <SmallButton
              onClick={() =>
                setDraft((current) => ({
                  ...current,
                  payments: [...current.payments, ""],
                }))
              }
            >
              + Opção de pagamento
            </SmallButton>
          </Card>

          <CompactEdit
            title="Critérios de aceitação"
            preview={draft.criteriaVolumetric}
            onEdit={() =>
              setEditBlock({
                title: "Critérios de aceitação",
                fields: [
                  { key: "criteriaVolumetricTitle", label: "Título volumétrica" },
                  { key: "criteriaVolumetric", label: "Calibração volumétrica", rows: 4 },
                  { key: "criteriaDensityTitle", label: "Título densidade" },
                  { key: "criteriaDensity", label: "Calibração de densidade", rows: 3 },
                  { key: "criteriaTemperatureTitle", label: "Título temperatura" },
                  { key: "criteriaTemperature", label: "Temperatura / malha", rows: 3 },
                ],
              })
            }
          />
          <CompactEdit
            title="Dados bancários"
            preview={`${draft.bank} · Ag. ${draft.bankAgency} · ${draft.bankAccount}`}
            onEdit={() =>
              setEditBlock({
                title: "Dados bancários",
                fields: [
                  { key: "bank", label: "Banco" },
                  { key: "bankCode", label: "Código" },
                  { key: "bankAccount", label: "Conta corrente" },
                  { key: "bankAgency", label: "Agência" },
                  { key: "pix", label: "Pix" },
                ],
              })
            }
          />
          <CompactEdit
            title="Responsabilidades"
            preview={draft.truckResponsibility}
            onEdit={() =>
              setEditBlock({
                title: "Responsabilidades",
                fields: [
                  { key: "truckResponsibility", label: "Caminhões tanque", rows: 3 },
                  { key: "connectionWithoutText", label: "Sem assistente técnico", rows: 3 },
                  { key: "connectionWithText", label: "Com assistente técnico", rows: 3 },
                ],
              })
            }
          />
          <CompactEdit
            title="Documentos a serem entregues"
            preview={draft.documentsInstruments}
            onEdit={() =>
              setEditBlock({
                title: "Documentos a serem entregues",
                fields: [
                  { key: "documentsStandards", label: "Dos padrões", rows: 4 },
                  { key: "documentsInstruments", label: "Dos instrumentos", rows: 4 },
                  { key: "documentsNorms", label: "Norma a ser aplicada", rows: 4 },
                ],
              })
            }
          />

          <Card title="Assinatura">
            <Grid>
              <Field label="Nome">
                <TextInput
                  value={draft.signerName}
                  onChange={(signerName) => patch({ signerName })}
                />
              </Field>
              <Field label="Cargo">
                <TextInput
                  value={draft.signerRole}
                  onChange={(signerRole) => patch({ signerRole })}
                />
              </Field>
            </Grid>
          </Card>
        </div>
      </div>

      <div
        className={
          tab === "previa" ? "overflow-x-auto pb-6" : "hidden print:block"
        }
        data-testid="proposal-preview"
      >
        <ProposalDocument draft={draft} />
      </div>
    </div>
  );
}
