export type ServiceMode = "included" | "optional" | "off";

export type ConnectionsMode = "both" | "withoutTechnician" | "withTechnician";

/** Assinatura no PDF da proposta. */
export type ProposalSignatureMode = "line" | "electronic" | "digital";

/** Situação comercial da proposta (lista / abas do escritório). */
export type ProposalStatus =
  | "rascunho"
  | "emitida"
  | "aprovada"
  | "cancelada";

export type ProposalService = {
  id: ServiceId;
  title: string;
  text: string;
  mode: ServiceMode;
};

export type ProposalSystemRow = {
  id: string;
  system: string;
  product: string;
  quantity: number;
  /** Vazões em L/min — não existe no cadastro, o escritório preenche. */
  flow: string;
};

/** Quantidade e valor ficam como texto para o campo não "pular" ao digitar. */
export type ProposalItem = {
  id: string;
  description: string;
  quantity: string;
  unit: string;
  unitValue: string;
};

export type ProposalCounts = {
  meters: number;
  pt100: number;
  meshes: number;
  densimeters: number;
};

export type ProposalDraft = {
  clientId: string;
  number: string;
  revision: string;
  /** ISO `YYYY-MM-DD` */
  issueDate: string;
  validUntil: string;

  clientName: string;
  cnpj: string;
  address: string;
  site: string;
  requester: string;
  phone: string;
  email: string;

  scope: string;
  services: ProposalService[];
  counts: ProposalCounts;
  systems: ProposalSystemRow[];
  notes: string;
  truckResponsibility: string;
  connections: ConnectionsMode;
  deliveryDays: string;

  items: ProposalItem[];
  discount: string;
  taxes: string;
  payments: string[];

  signerName: string;
  signerRole: string;
  /**
   * Como a assinatura aparece no PDF impresso.
   * - `line`: só o nome/cargo sob a linha
   * - `electronic`: carimbo "Assinado eletronicamente por…"
   * - `digital`: reserva espaço para ICP-Brasil
   */
  signatureMode: ProposalSignatureMode;
  /** rascunho → emitida (PDF) → aprovada / cancelada */
  status: ProposalStatus;
  /** ISO datetime da última gravação no navegador. */
  updatedAt: string;
};

export const SERVICE_IDS = [
  "mechanical",
  "config",
  "volumetric",
  "temperature",
  "density",
  "meterTemperature",
] as const;

export type ServiceId = (typeof SERVICE_IDS)[number];

export const SERVICE_MODE_LABELS: Record<ServiceMode, string> = {
  included: "Incluso",
  optional: "Opcional",
  off: "Não incluir",
};

export const CONNECTIONS_LABELS: Record<ConnectionsMode, string> = {
  both: "Oferecer as duas opções",
  withoutTechnician: "Sem assistente técnico",
  withTechnician: "Com assistente técnico",
};

export const SIGNATURE_MODE_LABELS: Record<ProposalSignatureMode, string> = {
  line: "Somente nome (sem carimbo)",
  electronic: "Assinatura eletrônica",
  digital: "Espaço para assinatura digital (ICP-Brasil)",
};

export const PROPOSAL_STATUS_LABELS: Record<ProposalStatus, string> = {
  rascunho: "Rascunho",
  emitida: "Emitida",
  aprovada: "Aprovada",
  cancelada: "Cancelada",
};

/** Rascunhos antigos sem o campo saem com carimbo eletrônico. */
export function normalizeSignatureMode(
  value: unknown,
): ProposalSignatureMode {
  if (value === "electronic" || value === "digital" || value === "line") {
    return value;
  }
  return "electronic";
}

export const DEFAULT_PAYMENTS = [
  "20% no pedido + 20% na conclusão + 60% à 30DDL",
  "100% a 21 DDL",
];

export const ACCEPTANCE_CRITERIA = {
  volumetric:
    "Em 2 repetições de cada vazão com erro de até 0,05% ou conforme manual do equipamento. Em caso de não conformidade do equipamento será informada ao responsável da base e emitido o certificado de calibração de não conformidade;",
  density:
    "O erro máximo admissível na calibração da densidade para medidores Coriolis é de até 1,0 kg/m³;",
  temperature:
    "O erro máximo admissível na calibração de um sensor PT100 segue os limites de tolerância definidos pela norma internacional IEC 60751, Classe B de até 0,30ºC.",
} as const;

export const GS_COMPANY = {
  legalName: "GS SOLUÇÕES LTDA",
  tradeName: "GS SOLUÇÕES",
  cnpj: "64.949.495/0001-82",
  ie: "75.107.007-6",
  im: "5275155",
  street: "AV. GENMO DEODORO, 1893",
  neighborhood: "CREMAÇÃO",
  city: "BELÉM",
  uf: "PA",
  cep: "66.040-140",
  phone: "21 9.95788574",
  footerPhone: "(21) 9.9578-8574",
  email: "cleber@gssolucoestec.com.br",
  site: "https://gssolucoestec.com.br/",
  address: "Av. Genmo Deodoro, 1893, Cremação, Belém/PA. CEP 66.040-140",
  simples: "Sim",
  bank: "Santander",
  bankCode: "33",
  bankAccount: "13.001251-2",
  bankAgency: "2106",
  pix: "64.949.495/0001-82",
} as const;

export const GS_STANDARDS = [
  {
    equipment: "Medidor Coriolis",
    maker: "Micron Motion",
    model: "F300S",
    uncertainty: "0,08%",
    bias: "0,01%",
  },
  {
    equipment: "Bloco Seco",
    maker: "Laborcal",
    model: "FLB - 40",
    uncertainty: "- 0,2 ºC",
    bias: "0,5ºC",
  },
  {
    equipment: "Gerador de Sinais",
    maker: "FNRST",
    model: "Sg-004",
    uncertainty: "- 0,2 ºC",
    bias: "0,2 ºC",
  },
] as const;

export const GS_ABOUT =
  "A GS SOLUÇÕES LTDA é especializada em instrumentação, medição, calibração e automação industrial. Atuamos com precisão, qualidade e responsabilidade técnica para dar confiabilidade e segurança aos processos dos nossos clientes. GS SOLUÇÕES LTDA — Precisão que move a indústria.";

/** Valores institucionais (seção “Valores” da proposta). */
export const GS_OBJECTIVES = [
  "Qualidade — excelência em cada serviço realizado;",
  "Precisão — resultados confiáveis e tecnicamente consistentes;",
  "Segurança — respeito às normas e aos procedimentos;",
  "Ética — transparência, responsabilidade e integridade;",
  "Comprometimento — dedicação às necessidades e aos objetivos dos clientes;",
  "Inovação — busca constante por novas tecnologias e melhorias.",
];

export const GS_MISSION =
  "Oferecer soluções técnicas de excelência em instrumentação, medição, calibração e automação industrial, garantindo confiabilidade, segurança e eficiência aos processos de nossos clientes.";

export const GS_VISION =
  "Ser reconhecida como referência em soluções técnicas industriais, pela qualidade dos serviços, competência profissional, inovação e compromisso com a satisfação dos clientes.";

export const GS_QUALITY_POLICY =
  "Na GS SOLUÇÕES LTDA, entendemos que cada medição, cada instrumento e cada processo industrial exige responsabilidade e precisão. Trabalhamos para entregar confiança, segurança e soluções que agregam valor aos negócios de nossos clientes.";

export function serviceTitle(id: ServiceId): string {
  switch (id) {
    case "mechanical":
      return "Mecânica";
    case "config":
      return "Configuração";
    case "volumetric":
      return "Calibração Volumétrica";
    case "temperature":
      return "Calibração de Temperatura – PT100 e Malha";
    case "density":
      return "Calibração de Densidade";
    case "meterTemperature":
      return "Calibração de Temperatura do Medidor";
  }
}

export function serviceText(id: ServiceId, counts: ProposalCounts): string {
  const meters =
    counts.meters === 1
      ? "do medidor"
      : counts.meters > 1
        ? `dos ${counts.meters} medidores`
        : "dos medidores";
  const pt100 =
    counts.pt100 === 1
      ? "do PT100"
      : counts.pt100 > 1
        ? `dos ${counts.pt100} PT100`
        : "dos sensores PT100";
  const mesh =
    counts.meshes === 1
      ? "da malha de temperatura"
      : counts.meshes > 1
        ? `das ${counts.meshes} malhas de temperatura`
        : "das malhas de temperatura";
  const density =
    counts.densimeters === 1
      ? "do densímetro"
      : counts.densimeters > 1
        ? `dos ${counts.densimeters} densímetros`
        : "do medidor";
  switch (id) {
    case "mechanical":
      return "Montagem da tubulação de entrada, intermediária e saída do sistema. Instalação dos instrumentos de medição e controle;";
    case "config":
      return "Configuração do computador de vazão/preset conforme projeto do sistema;";
    case "volumetric":
      return `A calibração ${meters} do sistema será realizada utilizando o método de comparação com o Master Meter fornecido pela GS SOLUÇÕES;`;
    case "temperature":
      return `A calibração dos sensores de temperatura ${pt100} do sistema será realizada com a utilização de um forno de calibração do tipo Bloco; será realizada a calibração ${mesh};`;
    case "density":
      return `A calibração da densidade ${density} do sistema (Medidor Coriolis) será realizada com o método de comparação com o Master Meter fornecido pela GS SOLUÇÕES;`;
    case "meterTemperature":
      return `A calibração dos sensores de temperatura ${meters} do sistema será realizada com a utilização do Master Meter e Bloco;`;
  }
}

export function hasService(
  draft: ProposalDraft,
  id: ServiceId,
  includeOptional = true,
): boolean {
  return draft.services.some(
    (service) =>
      service.id === id &&
      (service.mode === "included" ||
        (includeOptional && service.mode === "optional")),
  );
}

export function servicesWithMode(draft: ProposalDraft, mode: ServiceMode) {
  return draft.services.filter((service) => service.mode === mode);
}

export function proposalNumberLabel(draft: ProposalDraft): string {
  const rev = draft.revision.trim();
  return rev ? `${draft.number} Rev.${rev}` : draft.number;
}

function toNumber(raw: string): number {
  return parseBrl(raw);
}

export function itemTotal(item: ProposalItem): number {
  return toNumber(item.quantity) * toNumber(item.unitValue);
}

export function proposalSubtotal(draft: ProposalDraft): number {
  return draft.items.reduce((sum, item) => sum + itemTotal(item), 0);
}

export function proposalTotal(draft: ProposalDraft): number {
  return Math.max(0, proposalSubtotal(draft) - parseBrl(draft.discount));
}

export function hasPrices(draft: ProposalDraft): boolean {
  return draft.items.some((item) => itemTotal(item) > 0);
}

export function formatBrl(value: number): string {
  const cents = Math.round(Math.abs(value) * 100);
  const whole = String(Math.floor(cents / 100));
  const frac = String(cents % 100).padStart(2, "0");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${value < 0 ? "-" : ""}R$ ${grouped},${frac}`;
}

/** Aceita "1.234,56", "1234,56", "1234.56" e "R$ 1.234,56". */
export function parseBrl(raw: string): number {
  let text = String(raw ?? "").replace(/[^0-9,.\-]/g, "");
  if (!text) return 0;
  if (text.includes(",")) {
    text = text.replace(/\./g, "").replace(",", ".");
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(text)) {
    text = text.replace(/\./g, "");
  }
  const value = Number(text);
  return Number.isFinite(value) ? value : 0;
}

export function formatQuantity(raw: string): string {
  const value = parseBrl(raw);
  if (value <= 0) return "";
  return Number.isInteger(value)
    ? String(value)
    : String(value).replace(".", ",");
}

export function formatDateBr(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return iso;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

/** Carimbo estável a partir da data de emissão (America/Sao_Paulo). */
export function proposalSignatureStamp(isoDate: string): string {
  const br = formatDateBr(isoDate);
  return br ? `${br} 12:00:00 -03:00` : "";
}

const MONTHS = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

export function formatDateLong(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return iso;
  const month = MONTHS[Number(match[2]) - 1] ?? "";
  return `${Number(match[3])} de ${month} de ${match[1]}`;
}

export function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
