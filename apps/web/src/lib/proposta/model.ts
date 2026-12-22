export type ServiceMode = "included" | "optional" | "off";

export type ConnectionsMode = "both" | "withoutTechnician" | "withTechnician";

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
  /** Nome da medição: vazão, densidade, temperatura ou outro componente. */
  measureName: string;
  /** Valor da medição — não existe no cadastro, o escritório preenche. */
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

export type ProposalStatus = "rascunho" | "aguardando" | "aprovada";

export type ProposalDraft = {
  /** Identifica esta proposta salva. Vazio enquanto ainda não foi gravada. */
  id: string;
  status: ProposalStatus;
  osNumber: string;
  savedAt: string;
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
  connectionWithoutText: string;
  connectionWithText: string;
  deliveryDays: string;
  criteriaVolumetricTitle: string;
  criteriaVolumetric: string;
  criteriaDensityTitle: string;
  criteriaDensity: string;
  criteriaTemperatureTitle: string;
  criteriaTemperature: string;
  bank: string;
  bankCode: string;
  bankAccount: string;
  bankAgency: string;
  pix: string;
  documentsStandards: string;
  documentsInstruments: string;
  documentsNorms: string;

  items: ProposalItem[];
  discount: string;
  taxes: string;
  payments: string[];

  signerName: string;
  signerRole: string;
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

export const DEFAULT_PAYMENTS = [
  "20% no pedido + 20% na conclusão + 60% à 30DDL",
  "100% a 21 DDL",
];

export const CONNECTION_WITHOUT_TEXT =
  "Responsabilidade da empresa contratante com apoio do técnico da contratada, sendo necessário 1 pessoal da base para ficar no Preset e no apoio durante toda a calibração;";

export const CONNECTION_WITH_TEXT =
  "Responsabilidade da empresa contratada com apoio da contratante, sendo necessário 1 operador para ficar em cima do CT ou acompanhando durante a calibração;";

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
  "A GS SOLUÇÕES foi criada com o propósito de atender as principais áreas da indústria, com a experiência adquirida pelo profissional atuante há mais de 15 anos na área de Óleo e Gás, com opções inovadoras de equipamentos e serviços de alta qualidade, sempre com foco para obter os melhores resultados em seu processo e atender suas demandas, Agregando valores e conhecimentos, visando o contínuo aprimoramento em nossos serviços.";

export const GS_OBJECTIVES = [
  "Realizar o serviço de calibração com qualidade e segurança;",
  "Trazer solução de forma rápida, objetiva e duradoura;",
  "Contribuir com a melhora de Performance do cliente;",
  "Identificar os principais problemas na linha de produção.",
  "Trazer solução de forma rápida, objetiva e duradoura;",
];

export const GS_MISSION =
  "Prover serviços de alta qualidade, com foco na otimização de processos e na geração de resultados positivos para nossos clientes, através de soluções personalizadas e um atendimento diferenciado.";

export const GS_VISION =
  "Alcançar a satisfação total dos clientes, oferecendo soluções personalizadas e de alta qualidade.";

export const GS_QUALITY_POLICY =
  "Comprometemo-nos a fornecer serviços que superem as expectativas de nossos clientes, buscando a excelência em cada interação, além de incentivamos a participação de todos os colaboradores na busca pela melhoria contínua dos processos e serviços. Atendemos aos requisitos legais e normativos aplicáveis, garantindo a qualidade e a segurança em todas as etapas do serviço. Valorizamos o feedback dos nossos clientes e utilizamos suas sugestões para aprimorar continuamente nossos serviços.";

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

export function nextProposalRevision(revision: string): string {
  const current = Number.parseInt(revision.trim(), 10);
  const next = Number.isFinite(current) ? current + 1 : 1;
  return String(Math.max(0, next)).padStart(2, "0");
}

export function proposalLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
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

/**
 * Máscara de digitação BR: `9000` → `9.000`, `10800,5` → `10.800,5`.
 * Com `complete`, fecha em duas casas: `9.000,00`.
 */
export function formatBrlInput(raw: string, complete = false): string {
  const text = String(raw ?? "").replace(/[^\d,.]/g, "");
  if (!text) return "";

  const lastComma = text.lastIndexOf(",");
  const lastDot = text.lastIndexOf(".");
  let intDigits = "";
  let fracDigits = "";
  let hasDecimal = false;

  if (lastComma >= 0 && lastComma > lastDot) {
    hasDecimal = true;
    intDigits = text.slice(0, lastComma).replace(/\D/g, "");
    fracDigits = text.slice(lastComma + 1).replace(/\D/g, "").slice(0, 2);
  } else if (
    lastDot >= 0 &&
    lastComma < 0 &&
    text.indexOf(".") === lastDot &&
    /^\d{1,2}$/.test(text.slice(lastDot + 1))
  ) {
    // "9000.5" / "9000.50" — ponto decimal, não milhar.
    hasDecimal = true;
    intDigits = text.slice(0, lastDot).replace(/\D/g, "");
    fracDigits = text.slice(lastDot + 1).replace(/\D/g, "").slice(0, 2);
  } else {
    intDigits = text.replace(/\D/g, "");
  }

  if (!intDigits && !hasDecimal && !complete) return "";
  intDigits = intDigits.replace(/^0+(?=\d)/, "");
  if (!intDigits) intDigits = "0";
  const grouped = intDigits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  if (complete) {
    return `${grouped},${(fracDigits + "00").slice(0, 2)}`;
  }
  if (hasDecimal) return `${grouped},${fracDigits}`;
  return grouped;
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
