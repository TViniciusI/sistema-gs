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
import { flushSync } from "react-dom";
import { savePropostaToDriveAction } from "@/app/(app)/propostas/actions";
import { draftFromSeed, newRowId } from "@/lib/proposta/draft";
import { proposalElementToPdfBase64 } from "@/lib/proposta/pdf-drive";
import {
  CONNECTIONS_LABELS,
  SERVICE_MODE_LABELS,
  formatBrl,
  hasPrices,
  hasService,
  itemTotal,
  normalizeAcceptanceCriteria,
  normalizeProposalContent,
  normalizeProposalServices,
  proposalSubtotal,
  proposalTotal,
  serviceText,
  type ConnectionsMode,
  type ProposalAcceptanceCriteria,
  type ProposalCounts,
  type ProposalDraft,
  type ProposalItem,
  type ProposalSystemRow,
  type ServiceMode,
} from "@/lib/proposta/model";
import { AD_HOC_CLIENT_ID, type ProposalSeed } from "@/lib/proposta/seed";
import { FormattedTextArea } from "./format-text";
import {
  buildProposalExportHtml,
  utf8ToBase64,
} from "./proposal-html-export";
import { ProposalDocument } from "./proposal-document";

const STORAGE_PREFIX = "gs-proposta:v2:";

const inputClass =
  "w-full rounded-xl border border-navy/10 bg-white px-3 py-2 text-sm text-navy outline-none focus:border-brass";
const labelClass =
  "mb-1 block text-[11px] font-semibold uppercase tracking-[0.16em] text-navy/50";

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
  placeholder,
  type = "text",
  inputMode,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  inputMode?: "decimal" | "numeric" | "text";
}) {
  return (
    <input
      className={inputClass}
      type={type}
      inputMode={inputMode}
      value={value}
      placeholder={placeholder}
      onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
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

function loadSaved(clientId: string): ProposalDraft | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + clientId);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ProposalDraft>;
    if (!parsed || parsed.clientId !== clientId || !Array.isArray(parsed.items)) {
      return null;
    }
    const draft = parsed as ProposalDraft;
    const counts = draft.counts || {
      meters: 0,
      pt100: 0,
      meshes: 0,
      densimeters: 0,
    };
    return {
      ...draft,
      counts,
      services: normalizeProposalServices(draft.services, counts),
      acceptanceCriteria: normalizeAcceptanceCriteria(
        draft.acceptanceCriteria,
      ),
      ...normalizeProposalContent(draft),
    };
  } catch {
    return null;
  }
}

type Tab = "dados" | "previa";

const subscribeNothing = () => () => {};

/** O rascunho mora no navegador: só monta o editor depois da hidratação. */
export function ProposalEditor({ seed }: { seed: ProposalSeed }) {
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
  return <ProposalEditorInner seed={seed} />;
}

function ProposalEditorInner({ seed }: { seed: ProposalSeed }) {
  const router = useRouter();
  const [saved] = useState(() => loadSaved(seed.clientId));
  const [draft, setDraft] = useState<ProposalDraft>(
    () => saved ?? draftFromSeed(seed),
  );
  const [restored, setRestored] = useState(saved !== null);
  const [tab, setTab] = useState<Tab>("dados");
  const [driveBusy, setDriveBusy] = useState(false);
  const [driveMessage, setDriveMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_PREFIX + seed.clientId,
        JSON.stringify(draft),
      );
    } catch {
      /* armazenamento cheio ou bloqueado: a proposta continua na tela */
    }
  }, [draft, seed.clientId]);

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

  const setServiceTitle = (id: string, title: string) =>
    setDraft((current) => ({
      ...current,
      services: current.services.map((service) =>
        service.id === id ? { ...service, title } : service,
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
    window.localStorage.removeItem(STORAGE_PREFIX + seed.clientId);
    setDraft(draftFromSeed(seed));
    setRestored(false);
  };

  const approve = () => {
    if (
      !window.confirm(
        "O cliente aprovou esta proposta? Vamos abrir a nova OS com os dados dele.",
      )
    ) {
      return;
    }
    const query = new URLSearchParams({
      proposta: draft.number,
      ...(seed.clientId === AD_HOC_CLIENT_ID
        ? { nome: draft.clientName, cnpj: draft.cnpj }
        : { cliente: seed.clientId }),
    });
    router.push(`/os/nova?${query.toString()}`);
  };

  const print = () => {
    window.print();
  };

  const saveToDrive = async () => {
    setDriveMessage(null);
    setDriveBusy(true);
    try {
      flushSync(() => setTab("previa"));
      await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
      await new Promise((resolve) => setTimeout(resolve, 120));
      const root = document.querySelector(
        '[data-testid="proposal-preview"] #proposal-document, #proposal-document',
      ) as HTMLElement | null;
      if (!root) {
        setDriveMessage("Abra a prévia do documento e tente de novo.");
        return;
      }

      // Preferência: PDF real via API (sem baixar). HTML+JSON como reforço.
      const pdfData = await proposalElementToPdfBase64(root);
      const pdfRes = await fetch("/api/propostas/drive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          proposalNumber: draft.number || "sem-numero",
          clientName: draft.clientName,
          data: pdfData,
        }),
      });
      const pdfResult = (await pdfRes.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        folderUrl?: string;
      } | null;

      if (pdfRes.ok && pdfResult?.ok) {
        setDriveMessage(
          pdfResult.folderUrl
            ? `PDF salvo no Drive. Abrir pasta: ${pdfResult.folderUrl}`
            : "PDF salvo no Google Drive.",
        );
        if (pdfResult.folderUrl) {
          window.open(pdfResult.folderUrl, "_blank", "noopener,noreferrer");
        }
        return;
      }

      const html = buildProposalExportHtml(root.outerHTML);
      const result = await savePropostaToDriveAction({
        proposalNumber: draft.number || "sem-numero",
        clientName: draft.clientName || "Cliente",
        htmlBase64: utf8ToBase64(html),
        jsonBase64: utf8ToBase64(JSON.stringify(draft, null, 2)),
      });
      if (!result.ok) {
        setDriveMessage(
          pdfResult?.error ||
            result.error ||
            "Não salvou no Drive. Tente Imprimir / salvar PDF.",
        );
        return;
      }
      setDriveMessage(
        result.folderUrl
          ? `Salva no Drive (HTML). Abrir pasta: ${result.folderUrl}`
          : "Proposta salva no Google Drive.",
      );
    } catch (error) {
      const raw =
        error instanceof Error ? error.message : String(error || "");
      if (/react error #441|#441|digest/i.test(raw)) {
        setDriveMessage(
          "O servidor não recebeu o arquivo. Tente de novo ou use Imprimir.",
        );
      } else {
        setDriveMessage(raw || "Falha ao salvar a proposta no Drive.");
      }
    } finally {
      setDriveBusy(false);
    }
  };

  return (
    <div>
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
            disabled={driveBusy}
            onClick={() => void saveToDrive()}
            className="rounded-xl border border-navy/20 bg-white px-4 py-2.5 text-sm font-semibold text-navy hover:border-brass/50 disabled:opacity-60"
          >
            {driveBusy ? "Salvando no Drive…" : "Salvar no Drive"}
          </button>
          <button
            type="button"
            onClick={print}
            className="rounded-xl bg-brass px-4 py-2.5 text-sm font-semibold text-navy hover:bg-brass-2"
          >
            Imprimir / salvar PDF
          </button>
        </div>
      </div>
      {driveMessage ? (
        <p className="no-print mb-4 break-all text-xs text-navy/70">
          {driveMessage}
        </p>
      ) : null}

      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-navy/10 bg-white px-4 py-3">
        <div>
          <p className="text-sm font-semibold text-navy">
            Aprovação do cliente
          </p>
          <p className="text-xs text-navy/55">
            Envie a proposta ao cliente. Só depois da aprovação gere a OS, já
            com os dados dele preenchidos.
          </p>
        </div>
        <button
          type="button"
          onClick={approve}
          className="rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-brass hover:bg-navy-2"
        >
          Cliente aprovou — gerar OS
        </button>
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
          {restored
            ? "Rascunho recuperado deste navegador."
            : "Preenchida com o cadastro do cliente."}{" "}
          Alterações ficam salvas neste navegador.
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
            <Field label="Objeto e escopo">
              <FormattedTextArea
                rows={3}
                value={draft.scope}
                onChange={(scope) => patch({ scope })}
              />
            </Field>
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
                <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
                  <Field label="Título" className="min-w-[12rem] flex-1">
                    <TextInput
                      value={service.title}
                      onChange={(title) => setServiceTitle(service.id, title)}
                    />
                  </Field>
                  <Field label="Modo">
                    <select
                      className={inputClass}
                      value={service.mode}
                      aria-label={`Modo de ${service.title}`}
                      onChange={(e) =>
                        setServiceMode(
                          service.id,
                          e.target.value as ServiceMode,
                        )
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
                  </Field>
                </div>
                {service.mode !== "off" ? (
                  <Field label="Texto">
                    <FormattedTextArea
                      rows={3}
                      value={service.text}
                      onChange={(text) => setServiceText(service.id, text)}
                    />
                  </Field>
                ) : null}
              </div>
            ))}
          </Card>

          <Card
            title="Critérios de aceitação"
            hint="Texto do PDF (ex.: PT100 e Malha). Edite aqui — antes ficava fixo."
          >
            {(
              [
                ["volumetric", "Calibração volumétrica"],
                ["density", "Calibração de densidade"],
                ["temperature", "Calibração de temperatura – PT100"],
                ["temperatureMesh", "Calibração de malha de temperatura"],
              ] as const
            ).map(([key, label]) => (
              <Field key={key} label={label}>
                <FormattedTextArea
                  rows={3}
                  value={draft.acceptanceCriteria[key]}
                  onChange={(text) =>
                    patch({
                      acceptanceCriteria: {
                        ...draft.acceptanceCriteria,
                        [key]: text,
                      } satisfies ProposalAcceptanceCriteria,
                    })
                  }
                />
              </Field>
            ))}
            <p className="text-xs text-navy/50">
              No PDF só saem os critérios dos serviços marcados como Incluso ou
              Opcional (PT100 e Malha agora são serviços separados).
            </p>
          </Card>
        </div>

        <div className="space-y-4">
          <Card
            title="Sistemas e produtos"
            hint="Vêm dos medidores do cadastro do cliente. Preencha a vazão (L/min) de cada sistema."
          >
            {draft.systems.length === 0 ? (
              <p className="text-sm text-navy/50">
                Nenhum medidor encontrado no cadastro do cliente.
              </p>
            ) : null}
            {draft.systems.map((row) => (
              <div
                key={row.id}
                className="grid gap-2 rounded-2xl border border-navy/10 bg-paper/60 p-3 sm:grid-cols-[1fr_1fr_70px]"
              >
                <Field label="Sistema">
                  <TextInput
                    value={row.system}
                    onChange={(system) => patchSystem(row.id, { system })}
                  />
                </Field>
                <Field label="Produto / componente">
                  <TextInput
                    value={row.product}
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
                <Field label="Vazão (L/min)" className="sm:col-span-2">
                  <TextInput
                    value={row.flow}
                    placeholder="ex.: 200, 400, 600, 800"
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
            <Field label="Observação extra (opcional)">
              <FormattedTextArea
                rows={2}
                value={draft.notes}
                onChange={(notes) => patch({ notes })}
              />
            </Field>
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
            <Field label="Caminhões tanque (responsabilidade)">
              <FormattedTextArea
                rows={2}
                value={draft.truckResponsibility}
                onChange={(truckResponsibility) =>
                  patch({ truckResponsibility })
                }
              />
            </Field>
            {draft.connections !== "withTechnician" ? (
              <Field label="Texto — conexões sem assistente">
                <FormattedTextArea
                  rows={2}
                  value={draft.connectionsWithoutText}
                  onChange={(connectionsWithoutText) =>
                    patch({ connectionsWithoutText })
                  }
                />
              </Field>
            ) : null}
            {draft.connections !== "withoutTechnician" ? (
              <Field label="Texto — conexões com assistente">
                <FormattedTextArea
                  rows={2}
                  value={draft.connectionsWithText}
                  onChange={(connectionsWithText) =>
                    patch({ connectionsWithText })
                  }
                />
              </Field>
            ) : null}
          </Card>

          <Card
            title="Textos da empresa"
            hint="Tudo editável. Use N para negrito e ● ○ para marcadores."
          >
            <Field label="Subtítulo da capa">
              <TextInput
                value={draft.coverSubtitle}
                onChange={(coverSubtitle) => patch({ coverSubtitle })}
              />
            </Field>
            <Field label="Sobre a empresa">
              <FormattedTextArea
                rows={4}
                value={draft.aboutCompany}
                onChange={(aboutCompany) => patch({ aboutCompany })}
              />
            </Field>
            <Field label="Objetivos (uma linha cada)">
              <FormattedTextArea
                rows={5}
                value={draft.objectives}
                onChange={(objectives) => patch({ objectives })}
              />
            </Field>
            <Field label="Missão">
              <FormattedTextArea
                rows={3}
                value={draft.mission}
                onChange={(mission) => patch({ mission })}
              />
            </Field>
            <Field label="Visão">
              <FormattedTextArea
                rows={2}
                value={draft.vision}
                onChange={(vision) => patch({ vision })}
              />
            </Field>
            <Field label="Política de qualidade">
              <FormattedTextArea
                rows={4}
                value={draft.qualityPolicy}
                onChange={(qualityPolicy) => patch({ qualityPolicy })}
              />
            </Field>
          </Card>

          <Card
            title="Documentos e normas"
            hint="Deixe em branco para usar a lista automática. Uma linha por item."
          >
            <Field label="Dos padrões">
              <FormattedTextArea
                rows={3}
                value={draft.documentsStandards}
                onChange={(documentsStandards) =>
                  patch({ documentsStandards })
                }
              />
            </Field>
            <Field label="Dos instrumentos">
              <FormattedTextArea
                rows={3}
                value={draft.documentsInstruments}
                onChange={(documentsInstruments) =>
                  patch({ documentsInstruments })
                }
              />
            </Field>
            <Field label="Normas">
              <FormattedTextArea
                rows={3}
                value={draft.documentsNorms}
                onChange={(documentsNorms) => patch({ documentsNorms })}
              />
            </Field>
          </Card>

          <Card
            title="Conclusão"
            hint="Use {cliente} para inserir o nome do cliente automaticamente."
          >
            <Field label="Parágrafo 1">
              <FormattedTextArea
                rows={3}
                value={draft.conclusionP1}
                onChange={(conclusionP1) => patch({ conclusionP1 })}
              />
            </Field>
            <Field label="Parágrafo 2">
              <FormattedTextArea
                rows={3}
                value={draft.conclusionP2}
                onChange={(conclusionP2) => patch({ conclusionP2 })}
              />
            </Field>
            <Field label="Fechamento">
              <FormattedTextArea
                rows={2}
                value={draft.conclusionThanks}
                onChange={(conclusionThanks) => patch({ conclusionThanks })}
              />
            </Field>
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
                  <TextInput
                    value={item.unitValue}
                    inputMode="decimal"
                    placeholder="0,00"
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
                <TextInput
                  value={draft.discount}
                  inputMode="decimal"
                  placeholder="0,00"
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
