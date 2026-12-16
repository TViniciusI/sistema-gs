import type { ReactNode } from "react";
import {
  ACCEPTANCE_CRITERIA,
  GS_ABOUT,
  GS_COMPANY,
  GS_MISSION,
  GS_OBJECTIVES,
  GS_QUALITY_POLICY,
  GS_STANDARDS,
  GS_VISION,
  formatBrl,
  formatDateBr,
  formatDateLong,
  formatQuantity,
  hasService,
  itemTotal,
  parseBrl,
  proposalNumberLabel,
  proposalSignatureStamp,
  proposalSubtotal,
  proposalTotal,
  servicesWithMode,
  type ProposalDraft,
} from "@/lib/proposta/model";
import "./proposal-document.css";

function money(value: number): string {
  return value > 0 ? formatBrl(value) : "—";
}

function Title({ children }: { children: ReactNode }) {
  return <div className="pp-section-title">{children}</div>;
}

function Sub({ children }: { children: ReactNode }) {
  return <div className="pp-sub">{children}</div>;
}

function Pairs({ rows }: { rows: Array<[string, string]> }) {
  return (
    <dl className="pp-pairs">
      {rows.map(([label, value]) => (
        <div key={label} className="pp-pair">
          <dt>{label}</dt>
          <dd>{value || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

function GoldList({ items }: { items: string[] }) {
  return (
    <ul className="pp-list">
      {items.map((item, index) => (
        <li key={`${index}-${item}`}>{item}</li>
      ))}
    </ul>
  );
}

function Statement({ title, text }: { title: string; text: string }) {
  return (
    <div className="pp-statement">
      <h4>{title}</h4>
      <p>{text}</p>
    </div>
  );
}

function DataTable({
  headers,
  rows,
  widths,
  aligns,
}: {
  headers: string[];
  rows: string[][];
  widths?: string[];
  aligns?: Array<"left" | "center" | "right">;
}) {
  return (
    <table className="pp-table">
      <thead>
        <tr>
          {headers.map((header, index) => (
            <th
              key={header}
              style={widths ? { width: widths[index] } : undefined}
            >
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, rowIndex) => (
          <tr key={rowIndex}>
            {row.map((cell, index) => (
              <td key={index} style={{ textAlign: aligns?.[index] ?? "left" }}>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function RunningHeader({ draft }: { draft: ProposalDraft }) {
  return (
    <div className="pp-running-header">
      <div className="logo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/proposta/logo_gold_hd.png" alt="GS Soluções" />
        <i />
      </div>
      <div>
        <div className="pp-stamp">
          <b>PROPOSTA Nº</b>
          <span>{proposalNumberLabel(draft) || "—"}</span>
        </div>
        <div className="pp-stamp">
          <b>DATA DA EMISSÃO</b>
          <span>{formatDateBr(draft.issueDate)}</span>
        </div>
      </div>
    </div>
  );
}

function RunningFooter() {
  return (
    <div className="pp-running-footer">
      <div className="bars">
        <i />
        <i />
        <i />
      </div>
      <div className="cols">
        <div className="addr">
          {GS_COMPANY.tradeName} · CNPJ {GS_COMPANY.cnpj}
          <br />
          {GS_COMPANY.address}
        </div>
        <div className="contact">
          <b>{GS_COMPANY.footerPhone}</b>
          {GS_COMPANY.email}
          <br />
          {GS_COMPANY.site.replace(/^https?:\/\//, "").replace(/\/$/, "")}
        </div>
      </div>
    </div>
  );
}

function Cover({ draft }: { draft: ProposalDraft }) {
  return (
    <div className="proposal-cover">
      <div className="pp-strip-l" />
      <div className="pp-strip-r" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="proposal-cover-logo"
        src="/proposta/logo_gold_cover_hd.png"
        alt="GS Soluções"
      />
      <div className="proposal-cover-rule" />
      <h1 className="proposal-cover-title">
        <span>Proposta</span>
        <span>Técnica</span>
        <span className="accent">Comercial</span>
      </h1>
      <div className="proposal-cover-sub">Empresa Especializada</div>
      <div className="proposal-cover-cert">
        Proposta Nº {proposalNumberLabel(draft) || "—"}
      </div>
      <div className="proposal-cover-label">Cliente</div>
      <div className="proposal-cover-value">{draft.clientName || "—"}</div>
      <div className="proposal-cover-label">Data</div>
      <div className="proposal-cover-value">
        {formatDateLong(draft.issueDate)}
      </div>
    </div>
  );
}

function CompanySection() {
  return (
    <>
      <Title>Dados da Empresa</Title>
      <Pairs
        rows={[
          ["Razão Social", GS_COMPANY.legalName],
          ["Optante pelo Simples Nacional", GS_COMPANY.simples],
          ["Nome Fantasia", GS_COMPANY.tradeName],
          ["CNPJ", GS_COMPANY.cnpj],
          ["Insc. Estadual", GS_COMPANY.ie],
          ["Insc. Municipal", GS_COMPANY.im],
          ["Endereço", GS_COMPANY.street],
          ["Bairro", GS_COMPANY.neighborhood],
          ["Cidade", GS_COMPANY.city],
          ["UF", GS_COMPANY.uf],
          ["Telefone", GS_COMPANY.phone],
          ["CEP", GS_COMPANY.cep],
          ["E-mail", GS_COMPANY.email],
        ]}
      />
      <div className="pp-about">
        <div>
          <h3>
            Sobre a
            <br />
            Empresa
          </h3>
          <div className="dots">
            <i />
            <i />
            <i />
          </div>
        </div>
        <p className="pp-para">{GS_ABOUT}</p>
      </div>
      <Title>Valores</Title>
      <GoldList items={GS_OBJECTIVES} />
      <Statement title="Missão" text={GS_MISSION} />
      <Statement title="Visão" text={GS_VISION} />
      <Statement title="Compromisso" text={GS_QUALITY_POLICY} />
    </>
  );
}

function BankPairs() {
  return (
    <Pairs
      rows={[
        ["Banco", GS_COMPANY.bank],
        ["Código", GS_COMPANY.bankCode],
        ["Conta Corrente", GS_COMPANY.bankAccount],
        ["Agência", GS_COMPANY.bankAgency],
        ["Pix", GS_COMPANY.pix],
      ]}
    />
  );
}

function ClientAndScope({ draft }: { draft: ProposalDraft }) {
  const included = servicesWithMode(draft, "included");
  const optional = servicesWithMode(draft, "optional");
  return (
    <>
      <div className="pp-keep">
        <Title>Dados do Cliente</Title>
        <div className="pp-company-line">
          <small>Cliente</small>
          <strong>{draft.clientName || "—"}</strong>
        </div>
        <Pairs
          rows={[
            ["CNPJ", draft.cnpj],
            ["Local / Base", draft.site],
            ["Endereço", draft.address],
            ["Solicitante", draft.requester],
            ["Telefone", draft.phone],
            ["E-mail", draft.email],
          ]}
        />
      </div>
      <div className="pp-keep">
        <Title>Dados Bancários</Title>
        <BankPairs />
      </div>
      <Title>Descrição do Serviço</Title>
      <Sub>1. Objeto e Escopo</Sub>
      <p className="pp-para">{draft.scope.trim() || "—"}</p>
      {included.length > 0 ? (
        <>
          <Sub>2. Metodologia de Execução</Sub>
          {included.map((service) => (
            <Statement
              key={service.id}
              title={service.title}
              text={service.text}
            />
          ))}
        </>
      ) : null}
      {optional.length > 0 ? (
        <>
          <Sub>{included.length === 0 ? 2 : 3}. Serviços Opcionais</Sub>
          {optional.map((service) => (
            <Statement
              key={service.id}
              title={service.title}
              text={service.text}
            />
          ))}
        </>
      ) : null}
    </>
  );
}

function SystemsSection({ draft }: { draft: ProposalDraft }) {
  const summary = (
    [
      ["Medidores", draft.counts.meters],
      ["PT100", draft.counts.pt100],
      ["Malhas de Temperatura", draft.counts.meshes],
      ["Densímetros", draft.counts.densimeters],
    ] as Array<[string, number]>
  ).filter(([, count]) => count > 0);
  const showFlow = draft.systems.some((row) => row.flow.trim());
  if (summary.length === 0 && draft.systems.length === 0) return null;
  return (
    <>
      {summary.length > 0 ? (
        <div className="pp-keep">
          <Title>Resumo do Escopo</Title>
          <DataTable
            headers={summary.map(([label]) => label)}
            rows={[summary.map(([, count]) => String(count))]}
            aligns={summary.map(() => "center")}
          />
        </div>
      ) : null}
      {draft.systems.length > 0 ? (
        <>
          <Title>Sistemas e Produtos</Title>
          <DataTable
            headers={[
              "Sistema",
              "Produto / Componente",
              "Qtd.",
              ...(showFlow ? ["Vazão (L/min)"] : []),
            ]}
            rows={draft.systems.map((row) => [
              row.system,
              row.product || "—",
              String(row.quantity),
              ...(showFlow ? [row.flow.trim() || "—"] : []),
            ])}
            widths={
              showFlow ? ["27%", "27%", "9%", "37%"] : ["44%", "44%", "12%"]
            }
            aligns={["left", "left", "center", "left"]}
          />
        </>
      ) : null}
    </>
  );
}

function AdditionalInfo({ draft }: { draft: ProposalDraft }) {
  const hasVolumetric = hasService(draft, "volumetric");
  const hasDensity = hasService(draft, "density");
  const hasTemperature =
    hasService(draft, "temperature") || hasService(draft, "meterTemperature");
  const notes = draft.notes.trim();
  const truck = draft.truckResponsibility.trim();
  const showWithout = draft.connections !== "withTechnician";
  const showWith = draft.connections !== "withoutTechnician";

  const instruments: string[] = [];
  if (hasVolumetric) {
    instruments.push(
      "Certificado volumétrico rastreado dos medidores, com a utilização do Master Meter da GS SOLUÇÕES;",
    );
  }
  if (hasTemperature) {
    instruments.push(
      "Certificado rastreado das calibrações dos sensores de temperatura e malhas;",
    );
  }
  if (hasDensity) {
    instruments.push("Certificado rastreado das calibrações de densidade;");
  }
  if (instruments.length === 0) {
    instruments.push("Certificados rastreados das calibrações realizadas;");
  }

  const standards = ["Certificado acreditado dos padrões a serem utilizados;"];
  if (hasTemperature) {
    standards.push(
      "Certificado rastreado do gerador de sinais e do bloco seco a serem utilizados na calibração dos PT100 e da malha de temperatura;",
    );
  }

  const norms: string[] = [];
  if (hasVolumetric) {
    norms.push(
      "Serviço de calibração volumétrica, com base na portaria do Inmetro Nº 291, de 07 de julho de 2021;",
    );
  }
  if (hasTemperature || hasDensity) {
    norms.push(
      "Serviço de calibração de temperatura, malha e densidade com base na norma internacional IEC 60751;",
    );
  }

  return (
    <>
      <Title>Informações Adicionais do Serviço</Title>
      <GoldList
        items={[
          ...(notes ? [notes] : []),
          `O certificado da calibração será entregue em até ${
            draft.deliveryDays.trim() || "—"
          } dias úteis após a conclusão do serviço;`,
        ]}
      />
      {hasVolumetric || hasDensity || hasTemperature ? (
        <>
          <Title>Critérios de Aceitação</Title>
          {hasVolumetric ? (
            <Statement
              title="Calibração Volumétrica"
              text={ACCEPTANCE_CRITERIA.volumetric}
            />
          ) : null}
          {hasDensity ? (
            <Statement
              title="Calibração de Densidade"
              text={ACCEPTANCE_CRITERIA.density}
            />
          ) : null}
          {hasTemperature ? (
            <Statement
              title="Calibração de Temperatura / Malha de Temperatura"
              text={ACCEPTANCE_CRITERIA.temperature}
            />
          ) : null}
        </>
      ) : null}
      <Title>Responsabilidades</Title>
      {truck ? (
        <Statement title="Fornecimento de Caminhões Tanque" text={truck} />
      ) : null}
      {showWithout ? (
        <Statement
          title="Conexões de processo – sem assistente técnico"
          text="Responsabilidade da empresa contratante com apoio do técnico da contratada, sendo necessário 1 pessoal da base para ficar no Preset e no apoio durante toda a calibração;"
        />
      ) : null}
      {showWith ? (
        <Statement
          title="Conexões de processo – com assistente técnico"
          text="Responsabilidade da empresa contratada com apoio da contratante, sendo necessário 1 operador para ficar em cima do CT ou acompanhando durante a calibração;"
        />
      ) : null}
      <Title>Documentos a serem Entregues</Title>
      <Sub>1. Dos Padrões</Sub>
      <GoldList items={standards} />
      <Sub>2. Dos Instrumentos</Sub>
      <GoldList items={instruments} />
      {norms.length > 0 ? (
        <>
          <Sub>3. Norma a ser Aplicada</Sub>
          <GoldList items={norms} />
        </>
      ) : null}
    </>
  );
}

function Investment({ draft }: { draft: ProposalDraft }) {
  const payments = draft.payments.map((p) => p.trim()).filter(Boolean);
  const subtotal = proposalSubtotal(draft);
  const discount = parseBrl(draft.discount);
  return (
    <>
      <Title>Investimento</Title>
      <DataTable
        headers={["Descrição", "Quantidade", "Valor Unitário", "Valor Total"]}
        rows={draft.items.map((item) => {
          const quantity = formatQuantity(item.quantity);
          return [
            item.description || "—",
            quantity ? `${quantity} ${item.unit}`.trim() : "—",
            money(parseBrl(item.unitValue)),
            money(itemTotal(item)),
          ];
        })}
        widths={["42%", "20%", "19%", "19%"]}
        aligns={["left", "right", "right", "right"]}
      />
      <div className="pp-keep">
        <Title>Padrões GS SOLUÇÕES</Title>
        <DataTable
          headers={[
            "Equipamento",
            "Fabricante",
            "Modelo",
            "Incerteza",
            "Tendência Média da Medição",
          ]}
          rows={GS_STANDARDS.map((item) => [
            item.equipment,
            item.maker,
            item.model,
            item.uncertainty,
            item.bias,
          ])}
        />
      </div>
      <div className="pp-keep">
        <Title>Condições Comerciais</Title>
        <DataTable
          headers={["Condição", "Informação"]}
          widths={["38%", "62%"]}
          rows={[
            ["Impostos", draft.taxes.trim() || "—"],
            ["Valor do Serviço", money(subtotal)],
            ...(discount > 0
              ? [["Desconto", `- ${formatBrl(discount)}`]]
              : []),
            ["Valor total da Proposta", money(proposalTotal(draft))],
            ...payments.map((payment, index) => [
              `Condição de Pagamento – Opção ${index + 1}`,
              payment,
            ]),
            ["Validade da Proposta", formatDateBr(draft.validUntil)],
          ]}
        />
      </div>
    </>
  );
}

function Conclusion({ draft }: { draft: ProposalDraft }) {
  const client = draft.clientName.trim() || "a contratante";
  const mode = draft.signatureMode || "electronic";
  const who = draft.signerName.trim() || "—";
  const role = draft.signerRole.trim();
  return (
    <div className="pp-signature">
      <Title>Conclusão</Title>
      <p className="pp-para">
        Esperamos ansiosamente trabalhar com {client} e apoiar seus esforços de
        aprimoramento da automação e controle de processos. Acreditamos ser
        possível enfrentar os desafios futuros e estar prontos para trabalhar em
        parceria com você para oferecer uma solução eficaz de suporte de
        assistência técnica.
      </p>
      <p className="pp-para">
        Aproveito a oportunidade para me colocar à sua disposição para quaisquer
        esclarecimentos adicionais que se fizerem necessários, subscrevemo-nos.
      </p>
      <p className="pp-para" style={{ marginTop: "12pt", fontWeight: 700 }}>
        Agradeço sua atenção.
      </p>
      {mode === "electronic" ? (
        <div className="pp-e-stamp">
          <div className="pp-e-stamp-label">Assinado eletronicamente por:</div>
          <div className="pp-e-stamp-name">{who}</div>
          {role ? <div className="pp-e-stamp-line">Cargo: {role}</div> : null}
          <div className="pp-e-stamp-line">
            Data: {proposalSignatureStamp(draft.issueDate)}
          </div>
          <div className="pp-e-stamp-line">
            {GS_COMPANY.legalName} CNPJ:
            <br />
            {GS_COMPANY.cnpj}
          </div>
        </div>
      ) : (
        <>
          <div className="rule" />
          {mode === "digital" ? (
            <div className="pp-digital-space">
              Espaço para assinatura digital ICP-Brasil
            </div>
          ) : null}
          <div className="name">{who}</div>
          {role ? <div className="role">Cargo: {role}</div> : null}
        </>
      )}
      <div style={{ marginTop: "12pt" }}>
        <Pairs
          rows={[
            ["Data da Emissão", formatDateLong(draft.issueDate)],
            ["Proposta", proposalNumberLabel(draft)],
          ]}
        />
      </div>
    </div>
  );
}

export function ProposalDocument({ draft }: { draft: ProposalDraft }) {
  return (
    <div className="proposal-doc" id="proposal-document">
      <Cover draft={draft} />
      <div className="proposal-body">
        <div className="proposal-strips" aria-hidden="true">
          <div className="pp-strip-l" />
          <div className="pp-strip-r" />
        </div>
        <RunningHeader draft={draft} />
        <table className="proposal-flow">
          <thead>
            <tr>
              <td>
                <div className="proposal-spacer-head" />
              </td>
            </tr>
          </thead>
          <tfoot>
            <tr>
              <td>
                <div className="proposal-spacer-foot" />
              </td>
            </tr>
          </tfoot>
          <tbody>
            <tr>
              <td>
                <CompanySection />
                <div style={{ breakBefore: "page" }} />
                <ClientAndScope draft={draft} />
                <SystemsSection draft={draft} />
                <AdditionalInfo draft={draft} />
                <Investment draft={draft} />
                <Conclusion draft={draft} />
              </td>
            </tr>
          </tbody>
        </table>
        <RunningFooter />
      </div>
    </div>
  );
}
