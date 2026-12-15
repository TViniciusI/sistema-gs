import type { ReactNode } from "react";
import {
  type CertClient,
  densimeters,
  meterForCertificate,
  meters,
  pt100s,
  resolveCertificateInstallLocation,
  systemForCertificate,
  type CertInstrument,
} from "@/lib/certificado/context";
import {
  axisTicks,
  catalogRangeLabel,
  dash,
  DEFAULT_TECHNICIAN_CARGO,
  fmt,
  fmtFactor,
  fmtFactorText,
  formatCnpj,
  gsCertPrint,
  pct,
  withUnit,
} from "@/lib/certificado/format";
import {
  type CalibrationJob,
  type CalibrationStandard,
  type FlowPoint,
  type GenericPoint,
  type RunSetResult,
  type TelemetryChannel,
  channelHasFound,
  channelHasLeft,
  channelIsLevel,
  channelMeanError,
  channelTakes,
  conferenceResult,
  coriolisValue,
  cycleError,
  cycleIsFilled,
  filledGenericPoints,
  filledPoints,
  filledTelemetryChannels,
  genericStats,
  hasTemperatureConferenceCycles,
  isConductivity,
  isCoriolis,
  isInverted,
  isTelemetry,
  isTempKind,
  isVolumetric,
  jobLinearity,
  jobMeterFactors,
  jobPassed,
  leftConference,
  linearityApplicable,
  linearityOk,
  pointIsApproved,
  resultKLabel,
  resultULabel,
  resultVeffLabel,
  runErrorPercent,
  runFactor,
  runIsFilled,
  standardIsFilled,
  standardUncertaintyLabel,
  takeError,
  takeIsFilled,
  temperatureResultCycles,
  TELEMETRY_FIELD_CONDITIONS,
  TELEMETRY_PROCEDURE_DEFAULT,
  defaultMeasurementUnit,
  verificationResult,
} from "@/lib/certificado/job";
import {
  clampMeterFactorDigits,
  formatBrNumber,
  formatPercent,
  meanOrNull,
  sampleStdev,
} from "@/lib/certificado/math";
import type { CertificateMeta, Unit, NodeUnit, TableCell } from "./cert-types";
import {
  DocTitle,
  keepHyphenated,
  LabeledLine,
  LineChart,
  makeTable,
  Pairs,
  Para,
  SectionBar,
  SignatureBlock,
  SubHeading,
  SubSection,
  textStyle,
  visiblePairs,
  type Pair,
} from "./cert-ui";

const PQ30005 =
  "O instrumento foi calibrado de acordo com a instrução de trabalho GS SOLUÇÕES PQ-30.005 Rev.01. Este processo consiste em efetuar, pelo método de comparação direta, as indicações do instrumento sob calibração em relação às indicadas pelo sistema padrão nas instalações do cliente, baseado na Portaria nº 291, de 07 de julho de 2021 do Inmetro — para sistemas de medição dinâmica de líquidos.";

const TEMP_PROCEDURE_TEXT =
  "O instrumento foi calibrado de acordo com a instrução de trabalho GS SOLUÇÕES PQ-30.005 Rev.01. Este processo consiste em efetuar, pelo método de comparação direta, as indicações do instrumento sob calibração em relação às indicadas pelo sistema padrão nas instalações do cliente, baseado na Portaria NBR IEC 60751 — para especificar os requisitos e a relação temperatura/resistência de sensores industriais de temperatura de platina (como os populares Pt100), definindo curvas de calibração e classes de tolerância.";

const FLOW_COLUMN_TITLE = "Sistema padrão vazão média";

const VOLUMETRIC_NOTES = [
  "A calibração foi realizada nas instalações do Cliente.",
  "As vazões de calibração foram acordadas com o cliente, para uma melhor performance do sistema.",
  "Os resultados apresentados referem-se exclusivamente ao item calibrado, não sendo extensivo a quaisquer lotes.",
  "Este certificado de calibração só deve ser reproduzido por completo. Reprodução de partes requer aprovação por escrito da Empresa GS SOLUÇÕES.",
  "O erro do instrumento foi determinado pela relação entre o volume de referência (Display Master Totalizado) e o volume indicado (Display Teste Totalizado).",
  "Cálculo do erro percentual: Erro(%) = ((Vi − Vc) / Vc) × 100, em que Vc é o valor de referência e Vi o valor indicado.",
  "Cálculo do fator de correção Fc = volume de referência / volume do instrumento.",
  "Cálculo do meter factor novo (Mfn) = meter factor antigo (Mfa) × fator de correção (Fc).",
  "A incerteza expandida de medição U e o fator de abrangência k constam na tabela de resultados.",
  "Este certificado atende ao procedimento AG-PQ 30.005, de calibração de medidor de vazão de líquidos utilizando um padrão certificado como referência, e à Portaria nº 291, de 07 de julho de 2021 do Inmetro.",
  "Os resultados acima são válidos nas condições de calibração. Cabe ao usuário estimar as mudanças por utilizar o medidor em condições diferentes e as contribuições adicionais de incerteza.",
];

const VOLUMETRIC_NOTES_INVERTED = [
  "A calibração foi realizada nas instalações do Cliente.",
  "As vazões de calibração foram acordadas com o cliente, para uma melhor performance do sistema.",
  "Os resultados apresentados referem-se exclusivamente ao item calibrado, não sendo extensivo a quaisquer lotes.",
  "Este certificado de calibração só deve ser reproduzido por completo. Reprodução de partes requer aprovação por escrito da Empresa GS SOLUÇÕES.",
  "Calibração volumétrica com cálculo invertido: o fator segue o equipamento, Fc = volume do instrumento / volume de referência.",
  "Cálculo do fator de correção Fc = volume do instrumento (Display Teste Totalizado) / volume de referência (Display Master Totalizado).",
  "Cálculo do erro percentual: Erro(%) = (1 − Fc) × 100.",
  "Cálculo do meter factor novo (Mfn) = meter factor antigo (Mfa) × fator de correção (Fc).",
  "A incerteza expandida de medição U e o fator de abrangência k constam na tabela de resultados.",
  "Este certificado atende ao procedimento AG-PQ 30.005, de calibração de medidor de vazão de líquidos utilizando um padrão certificado como referência, e à Portaria nº 291, de 07 de julho de 2021 do Inmetro.",
  "Os resultados acima são válidos nas condições de calibração. Cabe ao usuário estimar as mudanças por utilizar o medidor em condições diferentes e as contribuições adicionais de incerteza.",
];

export type BuildContext = {
  job: CalibrationJob;
  client: CertClient | null;
  meta: CertificateMeta;
  cargoFor: (name: string) => string;
};

function genericNotes(job: CalibrationJob): string[] {
  const standardK = job.standards.find((s) => s.coverageK.trim());
  const k = coverageKText(job) || standardK?.coverageK.trim() || "2,00";
  const veff =
    job.effectiveDof.trim() || (job.measurementUncertainty.trim() ? "∞" : "∞");
  if (isConductivity(job)) {
    return [
      `A incerteza expandida de medição foi calculada conforme procedimento estabelecido pelo laboratório, considerando as contribuições relevantes para o processo de calibração. Fator de abrangência (k): ${k}. Probabilidade de abrangência: aproximadamente 95%.`,
      "Os padrões utilizados na calibração são rastreáveis ao Sistema Internacional de Unidades (SI), por meio de certificados de calibração emitidos por laboratórios competentes.",
      "Com base nos resultados obtidos, o instrumento apresentou os resultados descritos neste certificado nas condições estabelecidas durante a calibração.",
      "Observação: A declaração de conformidade com uma tolerância ou especificação somente deve ser realizada quando o critério de aceitação estiver previamente definido.",
      "Não é permitida a reprodução parcial deste documento.",
    ];
  }
  return [
    "A calibração foi realizada nas instalações do Cliente.",
    "Os resultados apresentados neste Certificado são válidos exclusivamente para o objeto verificado, não sendo extensivos a quaisquer lotes, mesmo que similares.",
    "Não é permitida a reprodução parcial deste documento.",
    `A incerteza expandida de medição relatada é declarada como a incerteza padrão da medição multiplicada pelo fator de abrangência k = ${k}, o qual para uma distribuição t com Veff = ${veff} graus de liberdades efetivos correspondente a uma probabilidade de abrangência de aproximadamente 95%. A incerteza padrão de medição foi determinada de acordo com a instrução de trabalho IT-5.4.8, a qual foi baseada na publicação EA-4/02.`,
    "Os resultados acima são válidos nas condições de calibração.",
  ];
}

function coverageKText(job: CalibrationJob): string {
  const text = job.coverageFactor.trim();
  if (text) return text;
  return job.measurementUncertainty.trim() ? "2,00" : "";
}

function node(key: string, element: ReactNode, keepNext = false): NodeUnit {
  return { t: "node", key, node: element, keepNext };
}

const bar = (title: string): NodeUnit =>
  node(`bar:${title}`, <SectionBar title={title} />, true);

const gap = (key: string, height: number): NodeUnit =>
  node(key, <div style={{ height: `${height}pt` }} />);

const resolvedMeasurementUnit = (job: CalibrationJob) =>
  job.measurementUnit.trim() || defaultMeasurementUnit(job.kind);

const mfDigits = (job: CalibrationJob) =>
  clampMeterFactorDigits(job.meterFactorDigits);

function coriolisFactorsOnCertificate(job: CalibrationJob, found: boolean) {
  if (!isCoriolis(job)) return [];
  return job.coriolisCoefficients.filter((c) => coriolisValue(c, found) !== "");
}

function serviceTitle(job: CalibrationJob): string {
  switch (job.kind) {
    case "volumetric":
      return "Serviço de Calibração Volumétrica";
    case "volumetricInverted":
      return "Serviço de Calibração Volumétrica (cálculo invertido)";
    case "temperature":
      return "Serviço de Calibração de Temperatura";
    case "temperatureMesh":
      return "Serviço de Calibração de Malha de Temperatura";
    case "density":
      return "Serviço de Calibração de Densidade";
    case "pressure":
      return "Serviço de Calibração de Pressão";
    case "conductivity":
      return "Serviço de Calibração de Condutividade";
    case "telemetry":
      return "Serviço de Calibração de Telemetria";
  }
}

function hasClient(job: CalibrationJob): boolean {
  return (
    gsCertPrint(job.clientName) !== "" ||
    job.serviceRequester.trim() !== "" ||
    job.clientCnpj.trim() !== "" ||
    job.clientAddress.trim() !== "" ||
    job.site.trim() !== ""
  );
}

function hasInstrument(job: CalibrationJob): boolean {
  return [
    job.equipmentType,
    job.manufacturer,
    job.model,
    job.serialNumber,
    job.workingPrinciple,
    job.installLocation,
    job.equipmentTag,
    job.concentrator,
    job.deviceId,
  ].some((v) => v.trim() !== "");
}

function hasConditions(job: CalibrationJob): boolean {
  return [
    job.ambientTemp,
    job.humidity,
    job.pressure,
    job.fluid,
    job.productDensity,
    job.productTemperature,
    job.tankType,
  ].some((v) => v.trim() !== "");
}

function clientPairs(ctx: BuildContext): Pair[] {
  const { job, client } = ctx;
  const cnpj = formatCnpj(job.clientCnpj.trim() || client?.cnpj.trim() || "");
  const address = job.clientAddress.trim() || client?.addressLine.trim() || "";
  const order = job.orderNumber.trim();
  const pairs: Pair[] = [];
  if (cnpj) pairs.push(["CNPJ", cnpj]);
  if (order) pairs.push(["Nº do Pedido", order]);
  if (address) pairs.push(["Endereço", address]);
  return pairs;
}

function clientHeader(ctx: BuildContext): ReactNode {
  const { job, client } = ctx;
  const requester = gsCertPrint(
    job.serviceRequester.trim() || client?.requester.trim() || "",
  );
  const clientName = gsCertPrint(
    job.clientName.trim() || client?.name.trim() || "",
  );
  return (
    <div>
      {requester ? (
        <LabeledLine
          label="Solicitante do serviço:  "
          value={requester}
          bottom={2}
        />
      ) : null}
      {clientName ? (
        <LabeledLine
          label={requester ? "Cliente / Contratante:  " : "Contratante:  "}
          value={clientName}
          bottom={3}
        />
      ) : null}
    </div>
  );
}

function describe(instrument: {
  tag: string;
  manufacturer: string;
  model: string;
  serialNumber: string;
}): string {
  return [
    instrument.tag ? `TAG: ${instrument.tag}` : "",
    instrument.manufacturer ? `Fab.: ${instrument.manufacturer}` : "",
    instrument.model ? `Mod.: ${instrument.model}` : "",
    instrument.serialNumber ? `N/S: ${instrument.serialNumber}` : "",
  ]
    .filter(Boolean)
    .join(" | ");
}

function systemPairs(ctx: BuildContext): Pair[] {
  const { job, client } = ctx;
  const system = systemForCertificate(job, client);
  const equipment = client?.equipment ?? [];
  const serialKey = job.serialNumber.trim().toLowerCase();
  const tagKey = job.equipmentTag.trim().toLowerCase();
  let matchedEq = serialKey
    ? equipment.find(
        (item) => item.serialNumber.trim().toLowerCase() === serialKey,
      )
    : undefined;
  if (!matchedEq && tagKey) {
    matchedEq = equipment.find(
      (item) => item.tag.trim().toLowerCase() === tagKey,
    );
  }

  const sysType =
    job.systemType.trim() ||
    system?.systemType.trim() ||
    matchedEq?.systemType.trim() ||
    "—";
  const tag =
    job.systemTag.trim() ||
    system?.tag.trim() ||
    matchedEq?.systemTag.trim() ||
    "";
  const location = resolveCertificateInstallLocation(
    job,
    null,
    system?.installLocation ?? "",
    matchedEq?.installLocation ?? "",
  );

  const pairs: Pair[] = [["Tipo de sistema", sysType]];
  if (tag) pairs.push(["TAG do sistema", tag]);
  if (location) pairs.push(["Local", location]);

  const isMeterJob = isVolumetric(job);
  const isDensityJob = job.kind === "density";

  const presetTag = job.presetTag.trim() || system?.assemblyTag.trim() || "";
  const presetMfg =
    job.presetManufacturer.trim() || system?.manufacturer.trim() || "";
  const presetModel = job.presetModel.trim() || system?.model.trim() || "";
  const presetSerial =
    job.presetSerial.trim() || system?.serialNumber.trim() || "";
  if (presetTag || presetSerial || presetModel) {
    pairs.push([
      "Preset do Sistema",
      describe({
        tag: presetTag,
        manufacturer: presetMfg,
        model: presetModel,
        serialNumber: presetSerial,
      }),
    ]);
  }

  if (!isMeterJob) {
    const meter = meters(system)[0];
    if (meter && (meter.tag || meter.serialNumber)) {
      pairs.push(["Medidor do Sistema", describe(meter)]);
    }
  }
  if (!isDensityJob) {
    const dens = densimeters(system)[0];
    if (dens && (dens.tag || dens.serialNumber)) {
      pairs.push(["Densímetro do Sistema", describe(dens)]);
    }
  }
  if (!isTempKind(job)) {
    const pt = pt100s(system)[0];
    // O app esconde o PT100 só pelo N/S igual ao do job; cadastros que repetem
    // o N/S do SKID em todos os instrumentos sumiam com o sensor do medidor.
    const tagKey = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, "");
    const sameTag =
      !job.equipmentTag.trim() ||
      (!!pt && tagKey(pt.tag) === tagKey(job.equipmentTag));
    const ptIsCalibrated =
      !!pt &&
      ((!!pt.id && pt.id === job.equipmentId.trim()) ||
        (pt.serialNumber.trim() !== "" &&
          pt.serialNumber.trim() === job.serialNumber.trim() &&
          sameTag));
    if (pt && !ptIsCalibrated && (pt.tag || pt.serialNumber)) {
      pairs.push(["Sensor de Temp. do Sistema", describe(pt)]);
    }
  }
  return pairs;
}

function instrumentsBlock(ctx: BuildContext, date: string): Unit[] {
  const { job, client } = ctx;
  const system = systemForCertificate(job, client);
  const matchedMeter = meterForCertificate(system, job);

  let meterDimensions = matchedMeter?.dimensions.trim() ?? "";
  if (!meterDimensions) {
    for (const m of meters(system)) {
      if (
        job.equipmentTag.trim() &&
        m.tag.trim().toLowerCase() !== job.equipmentTag.trim().toLowerCase()
      ) {
        continue;
      }
      if (m.dimensions.trim()) {
        meterDimensions = m.dimensions.trim();
        break;
      }
    }
  }

  const sub = (title: string, pairs: Pair[]): Unit => {
    const visible = visiblePairs(pairs);
    return node(
      `sub:${title}`,
      visible.length === 0 ? (
        <div />
      ) : (
        <SubSection title={title} pairs={visible} />
      ),
    );
  };
  const location: Pair[] = job.installLocation.trim()
    ? [["Local de Instalação", job.installLocation.trim()]]
    : [];

  if (isVolumetric(job)) {
    const principle =
      job.workingPrinciple.trim() ||
      matchedMeter?.workingPrinciple.trim() ||
      (job.equipmentType.toLowerCase().includes("coriolis")
        ? "Coriolis"
        : "Medição Volumétrica");
    return [
      sub("Medidor de Vazão:", [
        [
          "Fabricante",
          job.manufacturer.trim() || matchedMeter?.manufacturer.trim() || "",
        ],
        [
          "Nº de série",
          job.serialNumber.trim() || matchedMeter?.serialNumber.trim() || "",
        ],
        ...(meterDimensions
          ? ([["Diâmetro do Medidor", meterDimensions]] as Pair[])
          : []),
        ["Modelo", job.model.trim() || matchedMeter?.model.trim() || ""],
        ["Princípio de Funcionamento", principle],
        ["Tag", job.equipmentTag.trim() || matchedMeter?.tag.trim() || ""],
        ...location,
        ["Data da calibração", date],
      ]),
    ];
  }

  const fromRole = (
    list: CertInstrument[],
    predicate: (i: CertInstrument) => boolean,
  ) => list.find(predicate);

  if (isTempKind(job)) {
    const ptList = pt100s(system);
    const matchedPt =
      fromRole(ptList, (pt) => {
        const serial = job.serialNumber.trim().toLowerCase();
        const tag = job.equipmentTag.trim().toLowerCase();
        return (
          (serial !== "" &&
            (pt.serialNumber.trim().toLowerCase() === serial ||
              pt.meshSerialNumber.trim().toLowerCase() === serial)) ||
          (tag !== "" &&
            (pt.tag.trim().toLowerCase() === tag ||
              pt.meshTag.trim().toLowerCase() === tag)) ||
          job.equipmentId === pt.id ||
          job.equipmentId === `${pt.id}-mesh`
        );
      }) ?? null;
    const first = ptList[0];
    const pick = (
      own: string,
      matched: string | undefined,
      fallback: string | undefined,
    ) => own.trim() || matched?.trim() || fallback?.trim() || "";
    const isMesh = job.kind === "temperatureMesh";
    const principle =
      job.workingPrinciple.trim() ||
      matchedPt?.workingPrinciple.trim() ||
      (isMesh && matchedPt?.meshWorkingPrinciple.trim()
        ? matchedPt.meshWorkingPrinciple.trim()
        : isMesh
          ? "Malha de temperatura"
          : "Termorresistência");
    const hasMesh =
      !!matchedPt &&
      (matchedPt.meshTag ||
        matchedPt.meshSerialNumber ||
        matchedPt.meshModel ||
        matchedPt.meshManufacturer);
    const pairs: Pair[] = [
      [
        "Fabricante",
        pick(job.manufacturer, matchedPt?.manufacturer, first?.manufacturer),
      ],
      [
        "Nº de série",
        pick(job.serialNumber, matchedPt?.serialNumber, first?.serialNumber),
      ],
      ["Tag", pick(job.equipmentTag, matchedPt?.tag, first?.tag)],
      ["Modelo", pick(job.model, matchedPt?.model, first?.model)],
      ["Princípio de Funcionamento", principle],
    ];
    if (hasMesh && matchedPt) {
      if (matchedPt.meshTag.trim())
        pairs.push(["Tag da Malha", matchedPt.meshTag.trim()]);
      if (matchedPt.meshModel.trim())
        pairs.push(["Modelo da Malha", matchedPt.meshModel.trim()]);
      if (matchedPt.meshSerialNumber.trim()) {
        pairs.push(["Nº de Série da Malha", matchedPt.meshSerialNumber.trim()]);
      }
      if (
        matchedPt.meshWorkingPrinciple.trim() &&
        matchedPt.meshWorkingPrinciple.trim() !== principle
      ) {
        pairs.push([
          "Princípio da Malha",
          matchedPt.meshWorkingPrinciple.trim(),
        ]);
      }
    }
    pairs.push(...location, ["Data da calibração", date]);
    return [
      sub(
        isMesh
          ? "Sensor de Temperatura / Malha:"
          : "Sensor de Temperatura / PT100:",
        pairs,
      ),
    ];
  }

  if (job.kind === "density") {
    const list = densimeters(system);
    const matched =
      fromRole(list, (d) => {
        const serial = job.serialNumber.trim().toLowerCase();
        const tag = job.equipmentTag.trim().toLowerCase();
        return (
          (serial !== "" && d.serialNumber.trim().toLowerCase() === serial) ||
          (tag !== "" && d.tag.trim().toLowerCase() === tag) ||
          job.equipmentId === d.id
        );
      }) ?? null;
    const first = list[0];
    const pick = (own: string, m: string | undefined, f: string | undefined) =>
      own.trim() || m?.trim() || f?.trim() || "";
    return [
      sub("Densímetro:", [
        [
          "Fabricante",
          pick(job.manufacturer, matched?.manufacturer, first?.manufacturer),
        ],
        [
          "Nº de série",
          pick(job.serialNumber, matched?.serialNumber, first?.serialNumber),
        ],
        ["Tag", pick(job.equipmentTag, matched?.tag, first?.tag)],
        ["Modelo", pick(job.model, matched?.model, first?.model)],
        [
          "Princípio de Funcionamento",
          job.workingPrinciple.trim() ||
            matched?.workingPrinciple.trim() ||
            "Tubo Vibratório",
        ],
        ...location,
        ["Data da calibração", date],
      ]),
    ];
  }

  if (job.kind === "pressure") {
    const eqLow = `${job.equipmentType} ${job.number.trim()}`.toLowerCase();
    let title = "Instrumento de Pressão:";
    if (eqLow.includes("pressost")) title = "Pressostato:";
    else if (
      eqLow.includes("psv") ||
      eqLow.includes("valvula") ||
      eqLow.includes("alivio") ||
      eqLow.includes("seguranca")
    ) {
      title = "Válvula de Segurança (PSV):";
    } else if (eqLow.includes("transm")) title = "Transmissor de Pressão:";
    else if (eqLow.includes("manom") || eqLow.trim() === "")
      title = "Manômetro:";
    const principle =
      job.workingPrinciple.trim() ||
      (eqLow.includes("pressost")
        ? "Eletromecânico"
        : eqLow.includes("psv")
          ? "Mola calibrada"
          : eqLow.includes("transm")
            ? "Piezorresistivo"
            : "Deformação elástica (Bourdon)");
    return [
      sub(title, [
        ["Fabricante", job.manufacturer.trim()],
        ["Nº de série", job.serialNumber.trim()],
        ["Tag", job.equipmentTag.trim()],
        ["Modelo", job.model.trim()],
        ["Princípio de Funcionamento", principle],
        ...location,
        ["Data da calibração", date],
      ]),
    ];
  }

  if (isConductivity(job)) {
    return [
      sub("Condutivímetro:", [
        ["Fabricante", job.manufacturer.trim()],
        ["Nº de série", job.serialNumber.trim()],
        ["Tag", job.equipmentTag.trim()],
        ["Modelo", job.model.trim()],
        [
          "Princípio de Funcionamento",
          job.workingPrinciple.trim() || "Célula de condutividade",
        ],
        ...(job.measurementUnit.trim()
          ? ([["Unidade de medida", job.measurementUnit.trim()]] as Pair[])
          : []),
        ...location,
        ["Data da calibração", date],
      ]),
    ];
  }

  const principle =
    job.workingPrinciple.trim() || (isTelemetry(job) ? "Servo Operado" : "");
  return [
    sub("Instrumento:", [
      ["Fabricante", job.manufacturer.trim()],
      ["Nº de série", job.serialNumber.trim()],
      ["Tag", job.equipmentTag.trim()],
      ["Modelo", job.model.trim()],
      ...(principle
        ? ([["Princípio de Funcionamento", principle]] as Pair[])
        : []),
      ...location,
      ["Data da calibração", date],
    ]),
  ];
}

function conditionPairs(job: CalibrationJob): Pair[] {
  const hasFluid = job.fluid.trim() !== "";
  const dMin = job.fluidDensityMin.trim();
  const dMax = job.fluidDensityMax.trim();
  const vMin = job.fluidViscosityMin.trim();
  const vMax = job.fluidViscosityMax.trim();
  const hasDensity = hasFluid && (dMin !== "" || dMax !== "");
  const hasViscosity = hasFluid && (vMin !== "" || vMax !== "");
  const densityRef =
    job.fluidDensityRefTemp.trim() || job.fluidReferenceTemp.trim() || "20 °C";
  const viscosityRef = job.fluidViscosityRefTemp.trim() || "40 °C";
  const pairs: Pair[] = [
    ["Temperatura ambiente", withUnit(job.ambientTemp, "°C")],
    ["Umidade relativa do ar", withUnit(job.humidity, "%ur")],
    ["Pressão média atmosférica", withUnit(job.pressure, "hPa")],
  ];
  if (hasFluid) pairs.push(["Produto / fluido", job.fluid.trim()]);
  if (hasDensity) {
    if (dMin && dMax) {
      pairs.push(
        ["Densidade mínima (cadastro)", dMin],
        ["Densidade máxima (cadastro)", dMax],
      );
    } else {
      pairs.push([
        "Densidade do produto (cadastro)",
        catalogRangeLabel(dMin, dMax),
      ]);
    }
    pairs.push([
      "Temperatura de referência da densidade (cadastro)",
      densityRef,
    ]);
  }
  if (hasViscosity) {
    if (vMin && vMax) {
      pairs.push(
        ["Viscosidade mínima (cadastro)", vMin],
        ["Viscosidade máxima (cadastro)", vMax],
      );
    } else {
      pairs.push([
        "Viscosidade do produto (cadastro)",
        catalogRangeLabel(vMin, vMax),
      ]);
    }
    pairs.push([
      "Temperatura de referência da viscosidade (cadastro)",
      viscosityRef,
    ]);
  }
  if (job.productDensity.trim()) {
    pairs.push([
      "Densidade do produto na calibração",
      job.productDensity.trim(),
    ]);
  }
  if (job.productTemperature.trim()) {
    pairs.push([
      "Temperatura do produto na calibração",
      job.productTemperature.trim(),
    ]);
  }
  return pairs;
}

function uniqueStandards(job: CalibrationJob): CalibrationStandard[] {
  const seen = new Set<string>();
  const out: CalibrationStandard[] = [];
  for (const item of job.standards) {
    if (!standardIsFilled(item)) continue;
    const serial = item.serialNumber.trim().toLowerCase();
    const cert = item.certificate.trim().toLowerCase();
    const tag = item.tag.trim().toLowerCase();
    const key = serial
      ? `s:${serial}`
      : cert
        ? `c:${cert}|t:${tag}`
        : [tag, item.description.trim().toLowerCase()].join("|");
    if (key.replace(/\|/g, "") === "") continue;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

function standardsTable(job: CalibrationJob): Unit {
  if (isConductivity(job)) {
    const unit = resolvedMeasurementUnit(job);
    return makeTable({
      key: "standards",
      cols: "auto",
      columns: [
        { title: "Padrão" },
        { title: "Valor nominal", unit },
        { title: "Valor certificado", unit },
        { title: "Certificado nº" },
        { title: "Validade" },
      ],
      rows: uniqueStandards(job).map((item) => ({
        cells: [
          dash(item.tag.trim() ? item.tag : item.description),
          dash(item.nominalValue),
          dash(item.certifiedValue),
          dash(item.certificate),
          dash(item.validity),
        ],
      })),
    });
  }
  return makeTable({
    key: "standards",
    cols: "auto",
    columns: [
      "Identificação",
      "Nº de série",
      "Nº do certificado",
      "Descrição",
      "Incerteza",
      "Validade",
    ].map((title) => ({ title })),
    rows: uniqueStandards(job).map((item) => ({
      cells: [
        dash(item.tag),
        dash(item.serialNumber),
        dash(item.certificate),
        dash(item.description),
        dash(standardUncertaintyLabel(item)),
        dash(item.validity),
      ],
    })),
  });
}

function telemetryStandards(job: CalibrationJob): Unit[] {
  const items = uniqueStandards(job);
  return items.map((item, index) => {
    const pairs: Pair[] = [
      ["Fabricante", item.manufacturer.trim()],
      ["Modelo", item.model.trim()],
      ["N.º de série", item.serialNumber.trim()],
      ["TAG", item.tag.trim()],
      ["Certificado de calibração", item.certificate.trim()],
      ["Executante", item.executant.trim()],
      ["Data de calibração", item.calibrationDate.trim()],
      ["Validade", item.validity.trim()],
    ];
    return node(
      `tstd:${index}`,
      <div style={{ paddingTop: index > 0 ? "8pt" : 0 }}>
        <p
          className="gc-sublabel"
          style={{ fontSize: "8.4pt", paddingBottom: "3pt" }}
        >
          {item.description.trim() || `Padrão ${index + 1}`}
        </p>
        <Pairs pairs={pairs} />
      </div>,
    );
  });
}

function flowText(point: FlowPoint): string {
  const value = point.flowRate;
  if (value === null) return "—";
  const digits = Math.abs(value - Math.round(value)) < 1e-9 ? 0 : 1;
  return formatBrNumber(value, digits);
}

function flowUnitLabel(job: CalibrationJob): string {
  for (const point of filledPoints(job)) {
    const unit = point.flowUnit.trim();
    if (unit) return unit;
  }
  return "L/min";
}

const volumeUnitLabel = (job: CalibrationJob) => job.volumeUnit.trim() || "L";

function pointResult(
  point: FlowPoint,
  job: CalibrationJob,
  found: boolean,
): RunSetResult | null {
  const inverted = isInverted(job);
  if (found) return verificationResult(point, job.limits, inverted);
  const left = leftConference(point);
  const leftResult = left ? conferenceResult(left, job.limits, inverted) : null;
  return leftResult ?? verificationResult(point, job.limits, inverted);
}

function pointRuns(point: FlowPoint, found: boolean) {
  if (found) return point.verification.filter(runIsFilled);
  const last = leftConference(point);
  if (last) {
    const filled = last.runs.filter(runIsFilled);
    if (filled.length > 0) return filled;
  }
  return [];
}

function meanVolume(
  point: FlowPoint,
  found: boolean,
  standard: boolean,
): number | null {
  const runs = pointRuns(point, found);
  return meanOrNull(
    runs.map((run) => (standard ? run.standardVolume! : run.objectVolume!)),
  );
}

function uncertaintySample(job: CalibrationJob): FlowPoint | null {
  const points = filledPoints(job);
  for (const point of points) {
    if (resultULabel(job, point, true)) return point;
  }
  return points[0] ?? null;
}

function resultsIntro(job: CalibrationJob): ReactNode {
  const sample = uncertaintySample(job);
  const u = sample ? resultULabel(job, sample, true) : "";
  const k = sample ? resultKLabel(job, sample, true) : "";
  const veff = sample ? resultVeffLabel(job, sample, true) : "";
  const kText = k ? `k = ${k}` : "k";
  const veffText = veff ? `Veff = ${veff}` : "Veff";
  const uText = u ? `U = ${u}` : "U";
  return (
    <div>
      <Para size={8} spacing={1.2}>
        {`Os resultados da calibração referem-se aos valores médios de ${job.runCount} medições para cada ponto calibrado e estão contidos na(s) tabela(s) a seguir. A incerteza expandida de medição ${uText} relatada é declarada como a incerteza padrão de medição multiplicada pelo fator de abrangência ${kText}, o qual para uma distribuição t de Student com ${veffText} graus efetivos de liberdade, corresponde a uma probabilidade de abrangência de aproximadamente 95 %. A incerteza padrão de medição foi determinada de acordo com a publicação EA-4/02 de abril de 1998. Quando k for igual a 2,00, a distribuição de probabilidade é Normal.`}
      </Para>
    </div>
  );
}

function ukVeffSummary(job: CalibrationJob): Unit | null {
  const sample = uncertaintySample(job);
  const u = sample ? resultULabel(job, sample, true) : "";
  const k = sample ? resultKLabel(job, sample, true) : "";
  const veff = sample ? resultVeffLabel(job, sample, true) : "";
  const lin = jobLinearity(job);
  const linearity =
    linearityApplicable(job) && lin !== null ? formatPercent(lin) : "";
  if (!u && !k && !veff && !linearity) return null;
  const headers = [
    "Incerteza de Medição (U)",
    "Fator de Abrangência (k)",
    "Grau efetivo de liberdade (Veff)",
    ...(linearity ? ["Erro de Linearidade (%)"] : []),
  ];
  return makeTable({
    key: "ukveff",
    cols: "auto",
    columns: headers.map((title) => ({ title })),
    rows: [
      {
        cells: [
          dash(u),
          dash(k),
          dash(veff),
          ...(linearity ? [dash(linearity)] : []),
        ],
      },
    ],
  });
}

function meansTable(job: CalibrationJob, found: boolean): Unit {
  const flowUnit = flowUnitLabel(job);
  const volumeUnit = volumeUnitLabel(job);
  return makeTable({
    key: `means:${found}`,
    cols: [1.15, 1, 1, 0.85, 0.9, 0.9, 1.1, 1.05, 1.15],
    columns: [
      { title: FLOW_COLUMN_TITLE, unit: flowUnit },
      { title: "Display Master Totalizado", unit: volumeUnit },
      { title: "Display Teste Totalizado", unit: volumeUnit },
      { title: "Erro de indicação", unit: "(%)" },
      { title: "Desvio padrão amostral", unit: "(%)" },
      { title: "Repetibilidade", unit: "(%)" },
      { title: "Incerteza de Medição", unit: "(U)" },
      { title: "Fator de Abrangência", unit: "(k)" },
      { title: "Grau efetivo de liberdade", unit: "Veff" },
    ],
    rows: filledPoints(job).map((point) => {
      const result = pointResult(point, job, found);
      return {
        bg: "row" as const,
        cells: [
          flowText(point),
          fmt(meanVolume(point, found, true)),
          fmt(meanVolume(point, found, false)),
          pct(result?.meanError),
          pct(sampleStdev(result?.errors ?? [])),
          pct(result?.repeatability),
          dash(resultULabel(job, point, found)),
          dash(resultKLabel(job, point, found)),
          dash(resultVeffLabel(job, point, found)),
        ],
      };
    }),
  });
}

function chartPoints(job: CalibrationJob): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (const point of filledPoints(job)) {
    const error = pointResult(point, job, true)?.meanError;
    if (error === null || error === undefined || point.flowRate === null)
      continue;
    out.push({ x: point.flowRate, y: error });
  }
  return out;
}

function errorChart(job: CalibrationJob): ReactNode {
  const points = chartPoints(job);
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  return (
    <LineChart
      points={points}
      xTicks={axisTicks(Math.min(...xs), Math.max(...xs))}
      yTicks={axisTicks(Math.min(...ys), Math.max(...ys))}
      yLabel="Erro (%)"
      xLabel="Vazão (L/min)"
    />
  );
}

function coriolisBlock(job: CalibrationJob, found: boolean): Unit | null {
  const items = coriolisFactorsOnCertificate(job, found);
  if (items.length === 0) return null;
  const cols = [{ pt: 88 }, ...items.map(() => 1)];
  const gold = { cls: "gc-gold" };
  return {
    t: "table",
    key: `coriolis:${found}`,
    cols: cols.map((c) => (typeof c === "number" ? { flex: c } : c)),
    head: [],
    rows: [
      {
        key: "coriolis-h",
        bg: "none",
        cells: [
          { c: "Fator do Medidor:", cls: "gc-gold gc-factor-title" },
          ...items.map((item) => ({ c: item.label, cls: "gc-gold gc-strong" })),
        ],
      },
      {
        key: "coriolis-v",
        bg: "none",
        cells: [
          { c: "", cls: `${gold.cls} gc-factor-blank` },
          ...items.map((item) => coriolisValue(item, found)),
        ],
      },
    ],
    border: 0.45,
    padTop: 8,
    padBottom: 2,
  };
}

function calibrationFactorBar(
  job: CalibrationJob,
  found: boolean,
): Unit | null {
  const points = filledPoints(job);
  if (points.length === 0) return null;
  const unit = flowUnitLabel(job);
  const factors = jobMeterFactors(job, found);
  const mean = meanOrNull(factors);
  const digits = mfDigits(job);
  const kValue = (
    found
      ? job.meterKFactorFound
      : job.meterKFactorLeft.trim()
        ? job.meterKFactorLeft
        : job.meterKFactorFound
  ).trim();
  const showK = kValue !== "";
  const flowWithUnit = (point: FlowPoint) => {
    const flow = flowText(point);
    return flow === "—" ? "—" : `${flow} ${unit}`;
  };
  const bold = (text: string): TableCell => ({
    c: text,
    cls: "gc-gold gc-strong",
  });
  return {
    t: "table",
    key: `factors:${found}`,
    cols: [
      { pt: 86.1 },
      ...points.map(() => ({ flex: 1 })),
      { flex: 1 },
      ...(showK ? [{ flex: 1 }] : []),
    ],
    head: [],
    rows: [
      {
        key: "factors-h",
        bg: "none",
        cells: [
          { c: "Fator de Calibração", cls: "gc-gold gc-factor-title" },
          ...points.map((p) => bold(flowWithUnit(p))),
          bold("Fator de Cal. Médio"),
          ...(showK ? [bold("Fator k")] : []),
        ],
      },
      {
        key: "factors-v",
        bg: "none",
        cells: [
          { c: "", cls: "gc-gold gc-factor-blank" },
          ...factors.map((f) => fmt(f, digits)),
          fmt(mean, digits),
          ...(showK ? [fmtFactorText(kValue, digits)] : []),
        ],
      },
    ],
    border: 0.45,
    padTop: 8,
    padBottom: 2,
  };
}

function runsTable(job: CalibrationJob, found: boolean): Unit {
  const flowUnit = flowUnitLabel(job);
  const volumeUnit = volumeUnitLabel(job);
  const inverted = isInverted(job);
  const digits = mfDigits(job);
  const rows: { key: string; cells: TableCell[]; bg: "row" | "white" }[] = [];
  let alt = false;
  for (const point of filledPoints(job)) {
    const runs = pointRuns(point, found);
    if (runs.length === 0) continue;
    const result = pointResult(point, job, found);
    const bg = alt ? ("row" as const) : ("white" as const);
    runs.forEach((run, index) => {
      rows.push({
        key: `run:${point.id}:${index}`,
        bg,
        cells: [
          flowText(point),
          fmt(run.standardVolume),
          fmt(run.objectVolume),
          pct(runErrorPercent(run, inverted)),
          pct(result?.meanError),
          fmt(runFactor(run, inverted), digits),
          pct(result?.repeatability),
          dash(resultULabel(job, point, found)),
          dash(resultKLabel(job, point, found)),
          dash(resultVeffLabel(job, point, found)),
        ],
      });
    });
    alt = !alt;
  }
  return makeTable({
    key: `runs:${found}`,
    cols: [1.25, 1.05, 1.1, 0.9, 0.85, 0.85, 0.9, 0.95, 0.85, 0.95],
    columns: [
      { title: FLOW_COLUMN_TITLE, unit: flowUnit },
      { title: "Display Master Totalizado", unit: volumeUnit },
      { title: "Display Teste Totalizado", unit: volumeUnit },
      { title: "Erro de indicação", unit: "(%)" },
      { title: "Desvio Médio", unit: "(%)" },
      { title: "Fator de Correção", unit: "Fc" },
      { title: "Repetibilidade", unit: "(%)" },
      { title: "Incerteza de Medição", unit: "(U)" },
      { title: "Fator de Abrangência", unit: "(K)" },
      { title: "Grau efetivo de liberdade", unit: "Veff" },
    ],
    rows,
    border: 0.4,
  });
}

type TempRow = {
  pointLabel: string;
  meanStandard: number | null;
  meanInstrument: number | null;
  meanError: number | null;
  oldFactor: number | null;
  newValue: number | null;
  cycleCount: number;
};

function temperatureSummaryRows(job: CalibrationJob): TempRow[] {
  const ciclos = temperatureResultCycles(job);
  let maxPontos = 0;
  for (const ciclo of ciclos) {
    const n = ciclo.cycles.filter(cycleIsFilled).length;
    if (n > maxPontos) maxPontos = n;
  }
  const rows: TempRow[] = [];
  for (let ponto = 0; ponto < maxPontos; ponto++) {
    const standards: number[] = [];
    const instruments: number[] = [];
    const errors: number[] = [];
    let cycleCount = 0;
    let oldFactor: number | null = null;
    let newValue: number | null = null;
    for (const ciclo of ciclos) {
      const reading = ciclo.cycles[ponto];
      if (ponto < ciclo.cycles.length && reading && cycleIsFilled(reading)) {
        if (reading.standard !== null) standards.push(reading.standard);
        if (reading.instrument !== null) instruments.push(reading.instrument);
        const err = cycleError(reading);
        if (err !== null) errors.push(err);
        cycleCount++;
      }
      oldFactor ??= ciclo.oldFactor;
      newValue ??= ciclo.newValue;
    }
    if (standards.length === 0 && instruments.length === 0) continue;
    rows.push({
      pointLabel: `${ponto + 1}`,
      meanStandard: meanOrNull(standards),
      meanInstrument: meanOrNull(instruments),
      meanError: meanOrNull(errors),
      oldFactor,
      newValue,
      cycleCount,
    });
  }
  return rows;
}

function tempDisplayedError(
  meanStandard: number | null,
  meanInstrument: number | null,
): number | null {
  if (meanStandard === null || meanInstrument === null) return null;
  return Number(meanInstrument.toFixed(2)) - Number(meanStandard.toFixed(2));
}

function tempRowError(row: TempRow): number | null {
  return (
    tempDisplayedError(row.meanStandard, row.meanInstrument) ?? row.meanError
  );
}

function genericTable(job: CalibrationJob): Unit {
  const unit = resolvedMeasurementUnit(job);
  const isTemp = isTempKind(job);
  const isDensity = job.kind === "density";
  const points = filledGenericPoints(job);
  const digits = mfDigits(job);
  const showFactors = points.some(
    (p) => p.oldFactor !== null || p.newValue !== null,
  );
  const hasConferences = points.some((p) => p.conferences.some(cycleIsFilled));
  const hasTempInDensity =
    isDensity &&
    points.some((p) =>
      p.cycles.some((c) => cycleIsFilled(c) && c.temperature !== null),
    );

  if (isTemp) {
    const rows = temperatureSummaryRows(job);
    return makeTable({
      key: "gtable",
      cols: "auto",
      columns: [
        { title: "Ponto" },
        { title: "Sistema Padrão (Temperatura)", unit: "°C" },
        { title: "Instrumento (Temperatura)", unit: "°C" },
        { title: "Erro médio", unit: "°C" },
        ...(showFactors
          ? [{ title: "Fator antigo" }, { title: "Valor novo" }]
          : []),
        { title: "Ciclos" },
      ],
      rows: rows.map((row) => ({
        cells: [
          row.pointLabel,
          fmt(row.meanStandard, 2),
          fmt(row.meanInstrument, 2),
          fmt(tempRowError(row), 2),
          ...(showFactors
            ? [
                fmtFactor(row.oldFactor, digits),
                fmtFactor(row.newValue, digits),
              ]
            : []),
          `${row.cycleCount}`,
        ],
      })),
    });
  }

  if (isConductivity(job)) {
    const uDisplay = expandedUncertaintyDisplay(job);
    return makeTable({
      key: "gtable",
      cols: "auto",
      columns: [
        { title: "Ponto" },
        { title: "Valor de referência", unit },
        { title: "Indicação", unit },
        { title: "Erro", unit },
        { title: "Incerteza expandida", unit: `± ${unit}` },
        ...(showFactors
          ? [{ title: "Fator antigo" }, { title: "Valor novo" }]
          : []),
      ],
      rows: points.map((point, i) => ({
        cells: [
          point.label.trim() || `${i + 1}`,
          fmt(genericStats.meanStandard(point), 2),
          fmt(genericStats.meanInstrument(point), 2),
          fmt(genericStats.meanError(point), 3),
          uDisplay,
          ...(showFactors
            ? [
                fmtFactor(point.oldFactor, digits),
                fmtFactor(point.newValue, digits),
              ]
            : []),
        ],
      })),
    });
  }

  return makeTable({
    key: "gtable",
    cols: "auto",
    columns: [
      { title: "Ponto" },
      ...(hasTempInDensity ? [{ title: "Temp. Padrão", unit: "°C" }] : []),
      { title: isDensity ? "Padrão (Densidade)" : "Padrão (Ref.)", unit },
      { title: isDensity ? "Indicação (Densidade)" : "Indicação Média", unit },
      { title: hasConferences ? "Erro médio (Verif.)" : "Erro médio", unit },
      ...(hasConferences ? [{ title: "Erro médio (Conf.)", unit }] : []),
      ...(showFactors
        ? [{ title: "Fator antigo" }, { title: "Valor novo" }]
        : []),
      { title: "Ciclos" },
    ],
    rows: points.map((point, i) => {
      const filledCycles = point.cycles.filter(cycleIsFilled).length;
      const filledConf = point.conferences.filter(cycleIsFilled).length;
      return {
        cells: [
          point.label.trim() || `${i + 1}º Ponto`,
          ...(hasTempInDensity
            ? [fmt(genericStats.meanTemperature(point), 2)]
            : []),
          fmt(genericStats.meanStandard(point), 2),
          fmt(genericStats.meanInstrument(point), 2),
          fmt(genericStats.meanError(point), 3),
          ...(hasConferences
            ? [fmt(genericStats.meanConferenceError(point), 3)]
            : []),
          ...(showFactors
            ? [
                fmtFactor(point.oldFactor, digits),
                fmtFactor(point.newValue, digits),
              ]
            : []),
          `${filledCycles}${filledConf > 0 ? ` + ${filledConf} conf.` : ""}`,
        ],
      };
    }),
  });
}

function expandedUncertaintyDisplay(job: CalibrationJob): string {
  let rawU = job.measurementUncertainty.trim();
  if (!rawU) {
    const s = job.standards.find((x) => x.uncertainty.trim());
    if (s) rawU = s.uncertainty.trim();
  }
  if (!rawU) return "—";
  const clean = rawU.replace(/^±\s*/, "").trim();
  return clean || "—";
}

function genericChartPoints(
  job: CalibrationJob,
): { label: string; value: number }[] {
  if (isTempKind(job)) {
    const out: { label: string; value: number }[] = [];
    for (const row of temperatureSummaryRows(job)) {
      const err = tempRowError(row);
      if (err !== null) out.push({ label: row.pointLabel, value: err });
    }
    return out;
  }
  const out: { label: string; value: number }[] = [];
  filledGenericPoints(job).forEach((point, i) => {
    const err = genericStats.meanError(point);
    if (err !== null)
      out.push({ label: point.label.trim() || `${i + 1}`, value: err });
  });
  return out;
}

function genericChart(job: CalibrationJob): ReactNode {
  const points = genericChartPoints(job);
  const xs = points.map((_, i) => i);
  const ys = points.map((p) => p.value);
  const xTicks = points.length > 1 ? xs : [-1, 0, 1];
  return (
    <LineChart
      points={points.map((p, i) => ({ x: i, y: p.value }))}
      xTicks={xTicks}
      yTicks={axisTicks(Math.min(...ys), Math.max(...ys))}
      yLabel="Erro"
      xLabel="Ponto"
      xFormat={(value) => {
        const index = Math.round(value);
        if (
          Math.abs(value - index) > 0.01 ||
          index < 0 ||
          index >= points.length
        )
          return "";
        return points[index].label;
      }}
    />
  );
}

function genericRuns(job: CalibrationJob): Unit[] {
  const unit = resolvedMeasurementUnit(job);
  const isTemp = isTempKind(job);
  const isDensity = job.kind === "density";
  const conductivity = isConductivity(job);
  const standardColTitle = isTemp
    ? "Sistema Padrão (Temperatura)"
    : isDensity
      ? "Sistema Padrão (Densidade)"
      : conductivity
        ? "Valor de referência"
        : "Sistema Padrão";
  const instColTitle = isTemp
    ? "Instrumento (Temperatura)"
    : isDensity
      ? "Instrumento (Densidade)"
      : conductivity
        ? "Indicação"
        : "Instrumento";

  let rawU = job.measurementUncertainty.trim();
  if (!rawU) {
    const s = job.standards.find((x) => x.uncertainty.trim());
    if (s) rawU = s.uncertainty.trim();
  }
  if (!rawU) rawU = "0,50";
  let uUnit = "(%)";
  if (rawU.includes("%")) uUnit = "(%)";
  else if (rawU.includes("°") || isTemp) uUnit = "°C";
  else if (isDensity || rawU.toLowerCase().includes("kg")) uUnit = unit;
  const cleanU = rawU.replace(/[^0-9,.\-]/g, "").trim();
  const uDisplay = cleanU || rawU;

  let kDisplay = job.coverageFactor.trim();
  if (!kDisplay && coverageKText(job)) kDisplay = coverageKText(job);
  if (!kDisplay) {
    const s = job.standards.find((x) => x.coverageK.trim());
    if (s) kDisplay = s.coverageK.trim();
  }
  if (!kDisplay) kDisplay = "2,00";

  const points = filledGenericPoints(job);
  const maxCycles = Math.max(0, ...points.map((p) => p.cycles.length));
  const maxConferences = Math.max(
    0,
    ...points.map((p) => p.conferences.length),
  );

  const units: Unit[] = [];
  const title = (key: string, text: string, first: boolean): Unit =>
    node(
      key,
      <div style={{ paddingTop: first ? 0 : "8pt" }}>
        <SubHeading>{text}</SubHeading>
      </div>,
      true,
    );

  if (isTemp) {
    points.forEach((ciclo, ci) => {
      const filled = ciclo.cycles
        .map((cycle, index) => ({ cycle, index }))
        .filter((entry) => cycleIsFilled(entry.cycle));
      if (filled.length === 0) return;
      units.push(
        title(`gr:t:${ci}`, `${ci + 1}º Ciclo de Medição`, units.length === 0),
      );
      units.push(
        makeTable({
          key: `gr:tt:${ci}`,
          cols: [0.85, 1.15, 1.15, 0.8, 1.05, 0.9],
          columns: [
            { title: "Ponto" },
            { title: standardColTitle, unit },
            { title: instColTitle, unit },
            { title: "Erro", unit },
            { title: "Incerteza de Medição (U)", unit: uUnit },
            { title: "Fator de Abrangência", unit: "k" },
          ],
          rows: filled.map((entry) => ({
            cells: [
              `${entry.index + 1}`,
              fmt(entry.cycle.standard, 2),
              fmt(entry.cycle.instrument, 2),
              fmt(cycleError(entry.cycle), 2),
              uDisplay,
              kDisplay,
            ],
          })),
          border: 0.4,
        }),
      );
    });
    return units;
  }

  const showPointCol = isDensity && points.length > 1;
  for (let c = 0; c < maxCycles; c++) {
    const rows: {
      point: GenericPoint;
      cycle: GenericPoint["cycles"][number];
    }[] = [];
    for (const p of points) {
      if (c < p.cycles.length && cycleIsFilled(p.cycles[c]))
        rows.push({ point: p, cycle: p.cycles[c] });
    }
    if (rows.length === 0) continue;
    if (maxCycles > 1 || maxConferences > 0) {
      units.push(
        title(`gr:c:${c}`, `${c + 1}º Ciclo de Medição`, units.length === 0),
      );
    } else if (units.length > 0) {
      units.push(gap(`gr:gap:${c}`, 8));
    }
    units.push(
      makeTable({
        key: `gr:ct:${c}`,
        cols: isDensity
          ? [...(showPointCol ? [0.6] : []), 0.95, 1.15, 1.15, 0.8, 1.05, 0.9]
          : [1.2, 1.2, 0.85, 1.1, 1.0],
        columns: [
          ...(showPointCol ? [{ title: "Ponto" }] : []),
          ...(isDensity ? [{ title: "Temp. Padrão", unit: "°C" }] : []),
          { title: standardColTitle, unit },
          { title: instColTitle, unit },
          { title: "Erro", unit },
          { title: "Incerteza de Medição (U)", unit: uUnit },
          { title: "Fator de Abrangência", unit: "k" },
        ],
        rows: rows.map((entry) => ({
          cells: [
            ...(showPointCol ? [`${points.indexOf(entry.point) + 1}º`] : []),
            ...(isDensity ? [fmt(entry.cycle.temperature, 2)] : []),
            fmt(entry.cycle.standard, 2),
            fmt(entry.cycle.instrument, 2),
            fmt(cycleError(entry.cycle), 2),
            uDisplay,
            kDisplay,
          ],
        })),
        border: 0.4,
      }),
    );
  }

  for (let c = 0; c < maxConferences; c++) {
    const rows: {
      point: GenericPoint;
      cycle: GenericPoint["cycles"][number];
    }[] = [];
    for (const p of points) {
      if (c < p.conferences.length && cycleIsFilled(p.conferences[c])) {
        rows.push({ point: p, cycle: p.conferences[c] });
      }
    }
    if (rows.length === 0) continue;
    units.push(
      title(
        `gr:f:${c}`,
        maxConferences > 1
          ? `${c + 1}º Ciclo de Conferência (Após Ajuste)`
          : "Conferência (Após Ajuste)",
        units.length === 0,
      ),
    );
    units.push(
      makeTable({
        key: `gr:ft:${c}`,
        cols: isDensity
          ? [0.95, 1.15, 1.15, 0.8, 1.05, 0.9]
          : [1.2, 1.2, 0.85, 1.1, 1.0],
        columns: [
          ...(isDensity ? [{ title: "Temp. Padrão", unit: "°C" }] : []),
          { title: standardColTitle, unit },
          { title: instColTitle, unit },
          { title: "Erro", unit },
          { title: "Incerteza de Medição (U)", unit: uUnit },
          { title: "Fator de Abrangência", unit: "k" },
        ],
        rows: rows.map((entry) => ({
          cells: [
            ...(isDensity ? [fmt(entry.cycle.temperature, 2)] : []),
            fmt(entry.cycle.standard, 2),
            fmt(entry.cycle.instrument, 2),
            fmt(cycleError(entry.cycle), 2),
            uDisplay,
            kDisplay,
          ],
        })),
        border: 0.4,
      }),
    );
  }
  return units;
}

function telemetryInstrumentPairs(job: CalibrationJob): Pair[] {
  const principle = job.workingPrinciple.trim() || "Servo Operado";
  return [
    ["Instrumento", job.equipmentType.trim()],
    ["TAG", job.equipmentTag.trim()],
    ["Fabricante", job.manufacturer.trim()],
    ["Modelo", job.model.trim()],
    ["Princípio de Funcionamento", principle],
    ["Concentradora", job.concentrator.trim()],
    ["Device ID", job.deviceId.trim()],
    ["Nº de série", job.serialNumber.trim()],
    ["Local de instalação", job.installLocation.trim()],
  ];
}

function telemetryResultUnits(job: CalibrationJob, found: boolean): Unit[] {
  const out: Unit[] = [];
  job.telemetryChannels.forEach((channel: TelemetryChannel) => {
    const takes = channelTakes(channel, found).filter(takeIsFilled);
    if (takes.length === 0) return;
    const unit = channel.unit.trim();
    const mean = channelMeanError(channel, found);
    const level = channelIsLevel(channel);
    const showMean = level && takes.length > 1;
    const heading = found
      ? level
        ? "Verificação do transmissor de nível"
        : "Verificação do transmissor de temperatura"
      : level
        ? "Calibração do transmissor de nível"
        : "Calibração do transmissor de temperatura";
    const table = makeTable({
      key: `tel:${found}:${channel.id}`,
      cols: [1.1, 1.15, 1.25, 0.9, ...(showMean ? [0.95] : [])],
      columns: [
        { title: level ? "Tomada de prova" : "Sensor" },
        { title: "Padrão utilizado", unit },
        { title: "Instrumento sob prova", unit },
        { title: "Erro", unit },
        ...(showMean ? [{ title: "Erro médio", unit }] : []),
      ],
      rows: takes.map((take, i) => ({
        bg: i % 2 === 1 ? ("row" as const) : ("white" as const),
        cells: [
          level ? `${i + 1}` : channel.label,
          fmt(take.standard, 1),
          fmt(take.instrument, 1),
          fmt(takeError(take), 1),
          ...(showMean ? [i === 0 ? fmt(mean, 1) : ""] : []),
        ],
      })),
    });
    out.push({
      t: "keep",
      key: `telk:${found}:${channel.id}`,
      units: [
        node(
          `telh:${found}:${channel.id}`,
          <p
            className="gc-sublabel"
            style={{
              paddingTop: "4pt",
              paddingBottom: "4pt",
              fontSize: "8.2pt",
            }}
          >
            {heading}
          </p>,
          true,
        ),
        table,
        gap(`telg:${found}:${channel.id}`, 8),
      ],
    });
  });
  return out;
}

function notesItems(job: CalibrationJob): string[] {
  const items: string[] = [];
  if (isTelemetry(job)) {
    const custom = job.notes.trim();
    if (custom) {
      items.push(custom);
    } else {
      const model = job.model.trim();
      const tag = job.equipmentTag.trim();
      if (model && tag) {
        items.push(
          `O equipamento ${model} do ${tag} encontra-se aferido e calibrado, operando em perfeitas condições, sem demais observações.`,
        );
      } else if (tag) {
        items.push(
          `O equipamento do ${tag} encontra-se aferido e calibrado, operando em perfeitas condições, sem demais observações.`,
        );
      } else {
        items.push(
          "O equipamento encontra-se aferido e calibrado, operando em perfeitas condições, sem demais observações.",
        );
      }
    }
  } else if (job.notes.trim()) {
    items.push(job.notes.trim());
  }
  if (jobPassed(job) === false) {
    const failed: string[] = [];
    if (isVolumetric(job)) {
      for (const point of filledPoints(job)) {
        if (pointIsApproved(point, job.limits, isInverted(job))) continue;
        failed.push(
          point.flowRate === null
            ? "vazão"
            : `${formatBrNumber(point.flowRate, 0)} ${point.flowUnit}`,
        );
      }
      if (!linearityOk(job)) failed.push("linearidade");
    }
    const detail =
      failed.length === 0
        ? "Um ou mais pontos apresentaram erro fora do limite máximo admissível."
        : `Fora do limite em: ${failed.join(", ")}.`;
    items.push(`NÃO CONFORME: ${detail}`);
  }
  return items;
}

function goldListUnits(prefix: string, items: string[]): Unit[] {
  return items.map((item, index) =>
    node(
      `${prefix}:${index}`,
      <div className="gc-list">
        <div className="gc-li">
          <i />
          <p style={textStyle(8.4, 1.25)}>{keepHyphenated(item)}</p>
        </div>
      </div>,
    ),
  );
}

function notesUnits(job: CalibrationJob): Unit[] {
  const items = notesItems(job);
  if (items.length === 0) {
    return [
      node(
        "notes:empty",
        <p style={{ fontSize: "8pt", color: "#6B6560" }}>—</p>,
      ),
    ];
  }
  return goldListUnits("notes", items);
}

function issuedBlock(label: string, value: string, key: string): NodeUnit {
  return node(
    key,
    <div className="gc-kv" style={{ paddingTop: "4pt", paddingBottom: "6pt" }}>
      <span>{label.toUpperCase()}</span>
      <p>{value}</p>
    </div>,
  );
}

function signatoryUnits(ctx: BuildContext): Unit[] {
  const { job, meta, cargoFor } = ctx;
  if (isTelemetry(job)) {
    const field = job.fieldTechnicianName.trim();
    const signer = job.technicianName.trim();
    const signerRole = signer.toLowerCase().includes("cleber")
      ? "Diretor / Signatário autorizado"
      : "Signatário autorizado";
    return [
      node(
        "tsign:dates",
        <div className="gc-dates">
          {meta.date ? (
            <div className="gc-kv">
              <span>DATA DA CALIBRAÇÃO</span>
              <p>{meta.date}</p>
            </div>
          ) : (
            <div />
          )}
          {meta.issued ? (
            <div className="gc-kv">
              <span>DATA DA EMISSÃO</span>
              <p>{meta.issued}</p>
            </div>
          ) : (
            <div />
          )}
        </div>,
      ),
      node(
        "tsign:blocks",
        <div className="gc-sig-row">
          {field ? (
            <>
              <SignatureBlock name={field} role={cargoFor(field)} narrow />
              <div style={{ width: "24pt", flex: "none" }} />
            </>
          ) : null}
          <SignatureBlock name={signer || "—"} role={signerRole} narrow />
        </div>,
      ),
    ];
  }
  const name = job.technicianName.trim();
  const role = name.toLowerCase().includes("cleber")
    ? `Diretor / ${DEFAULT_TECHNICIAN_CARGO}`
    : cargoFor(name);
  return [
    issuedBlock("Data da emissão", meta.issued, "sign:issued"),
    node(
      "sign:block",
      <div className="gc-sig-center">
        <SignatureBlock name={dash(name)} role={`Cargo: ${role}`} />
      </div>,
    ),
  ];
}

function methodText(job: CalibrationJob): string {
  const custom = job.procedure.trim();
  if (
    custom &&
    custom.toLowerCase() !== "comparação direta" &&
    custom.toLowerCase() !== "comparacao direta"
  ) {
    return custom;
  }
  if (isVolumetric(job)) return PQ30005;
  if (isTempKind(job)) return TEMP_PROCEDURE_TEXT;
  if (isTelemetry(job)) return TELEMETRY_PROCEDURE_DEFAULT;
  return custom || "Comparação direta com o padrão nas instalações do cliente.";
}

function serviceDescription(job: CalibrationJob): Unit[] {
  if (isTempKind(job)) {
    const custom = job.procedure.trim();
    const isCustom =
      custom !== "" &&
      custom.toLowerCase() !== "comparação direta" &&
      custom.toLowerCase() !== "comparacao direta" &&
      !custom.includes("PQ-30.005");
    if (isCustom) {
      return [node("method", <Para>{custom}</Para>)];
    }
    return [
      node(
        "method:1",
        <Para style={{ paddingBottom: "3.75pt" }}>{TEMP_PROCEDURE_TEXT}</Para>,
      ),
      node(
        "method:2",
        <Para style={{ paddingBottom: "1.75pt" }}>
          O erro do instrumento foi determinado conforme expressão a seguir:
        </Para>,
      ),
      node(
        "method:3",
        <p className="gc-formula" style={textStyle(8.8)}>
          Erro = Vi - Vc
        </p>,
      ),
      node(
        "method:4",
        <Para size={8} spacing={1.25}>
          onde:
          <br />
          Vc -&gt; Valor Convencional (padrão)
          <br />
          Vi -&gt; Valor Indicado no Instrumento
        </Para>,
      ),
    ];
  }
  return [node("method", <Para>{methodText(job)}</Para>)];
}

export function buildUnits(ctx: BuildContext): Unit[] {
  const { job, meta } = ctx;
  const units: Unit[] = [];
  const push = (...items: (Unit | null)[]) => {
    for (const item of items) if (item) units.push(item);
  };
  const keep = (key: string, items: (Unit | null)[]): Unit => ({
    t: "keep",
    key,
    units: items.filter((item): item is Unit => item !== null),
  });

  push(
    node(
      "title",
      <DocTitle
        title="CERTIFICADO DE CALIBRAÇÃO"
        subtitle={serviceTitle(job)}
        number={meta.number}
      />,
    ),
  );

  if (hasClient(job)) {
    push(
      bar("Dados do Cliente"),
      node("client:header", clientHeader(ctx)),
      node("client:pairs", <Pairs pairs={clientPairs(ctx)} />),
    );
  }

  if (!isTelemetry(job)) {
    push(
      bar("Dados do Sistema"),
      node("system:pairs", <Pairs pairs={systemPairs(ctx)} />),
      bar("Características do Instrumento Calibrado"),
      ...instrumentsBlock(ctx, meta.date),
    );
  } else if (hasInstrument(job)) {
    push(
      bar("Instrumento sob Prova"),
      node("tinst:pairs", <Pairs pairs={telemetryInstrumentPairs(job)} />),
    );
  }

  push(bar("Metodologia de Execução"), ...serviceDescription(job));

  if (hasConditions(job) || isTelemetry(job)) {
    push(
      bar(
        isTelemetry(job)
          ? "Condições das Atividades"
          : "Condições da Calibração",
      ),
    );
    if (isTelemetry(job)) {
      push(
        node(
          "cond:text",
          <Para style={{ paddingBottom: "4pt" }} spacing={1.2}>
            {TELEMETRY_FIELD_CONDITIONS}
          </Para>,
        ),
      );
    }
    push(
      node(
        "cond:pairs",
        <Pairs
          pairs={
            isTelemetry(job)
              ? [
                  ["Tipo de tanque", job.tankType.trim()],
                  ["Local / base", job.site.trim()],
                ]
              : conditionPairs(job)
          }
        />,
      ),
    );
  }

  if (job.standards.some(standardIsFilled)) {
    push(bar("Padrões Envolvidos na Calibração"));
    if (isTelemetry(job)) push(...telemetryStandards(job));
    else push(standardsTable(job));
  }

  const hasVolResults = isVolumetric(job) && filledPoints(job).length > 0;
  // Kind errado (ex.: volumétrico sem corridas, mas com ciclos de temp/PT100):
  // ainda assim mostra a tabela genérica — senão o PDF sai só com cabeçalho.
  const hasGenericResults =
    !hasVolResults &&
    !isTelemetry(job) &&
    filledGenericPoints(job).length > 0;

  if (hasVolResults) {
    push(
      keep("vol:results", [
        bar("Resultados de Calibração"),
        node("vol:intro", resultsIntro(job)),
        ukVeffSummary(job) ? gap("vol:g0", 6) : null,
        ukVeffSummary(job),
        gap("vol:g1", 6),
        meansTable(job, true),
      ]),
    );
    if (chartPoints(job).length > 0) {
      push(
        keep("vol:chart", [
          bar("Representação Gráfica dos Resultados"),
          node("vol:chart:svg", errorChart(job)),
        ]),
      );
    }
    push(
      keep("vol:found", [
        bar("Valores Encontrados"),
        coriolisBlock(job, true),
        calibrationFactorBar(job, true),
      ]),
      keep("vol:foundruns", [
        bar("Resultados das Medições com os fatores encontrados"),
        runsTable(job, true),
      ]),
      keep("vol:left", [
        bar("Valores Deixados"),
        coriolisBlock(job, false),
        calibrationFactorBar(job, false),
      ]),
    );
    if (filledPoints(job).some((p) => leftConference(p) !== null)) {
      push(
        keep("vol:leftruns", [
          bar(
            "Resultados das Medições com os novos fatores aplicado na calibração",
          ),
          runsTable(job, false),
        ]),
      );
    }
    push(
      keep("vol:notes", [
        bar("Informações do resultado"),
        ...goldListUnits(
          "vnotes",
          isInverted(job) ? VOLUMETRIC_NOTES_INVERTED : VOLUMETRIC_NOTES,
        ),
      ]),
    );
  }

  if (isTelemetry(job) && filledTelemetryChannels(job).length > 0) {
    if (job.telemetryChannels.some(channelHasFound)) {
      push(
        keep("tel:found:intro", [
          bar("Resultado da Verificação"),
          node(
            "tel:found:text",
            <Para spacing={1.25}>
              A verificação com os resultados encontrados no instrumento sob
              prova, conforme dados e configurações informados neste documento,
              está detalhada nas tabelas a seguir.
            </Para>,
          ),
          gap("tel:found:gap", 6),
        ]),
        ...telemetryResultUnits(job, true),
      );
    }
    if (job.telemetryChannels.some(channelHasLeft)) {
      push(
        keep("tel:left:intro", [
          bar("Resultado da Calibração"),
          node(
            "tel:left:text",
            <Para spacing={1.25}>
              A calibração com os dados deixados no instrumento sob prova,
              conforme dados e configurações informados neste documento, está
              detalhada nas tabelas a seguir.
            </Para>,
          ),
          gap("tel:left:gap", 6),
        ]),
        ...telemetryResultUnits(job, false),
      );
    }
  } else if (hasGenericResults) {
    const points = filledGenericPoints(job);
    const isTemp = isTempKind(job);
    const showFactors = points.some(
      (p) => p.oldFactor !== null || p.newValue !== null,
    );
    const hasConferences = points.some((p) =>
      p.conferences.some(cycleIsFilled),
    );
    const hasMultipleCycles = points.some(
      (p) => p.cycles.filter(cycleIsFilled).length > 1,
    );
    const showSummary =
      isTemp || isConductivity(job)
        ? points.length > 0
        : hasMultipleCycles || showFactors || hasConferences;
    const tempUsesConference = isTemp && hasTemperatureConferenceCycles(job);
    if (showSummary) {
      push(
        keep("gen:results", [
          bar("Resultados de Calibração"),
          isTemp
            ? node(
                "gen:intro",
                <Para
                  size={8.5}
                  spacing={0}
                  style={{ lineHeight: "1.35", paddingBottom: "6pt" }}
                >
                  {tempUsesConference
                    ? "Os resultados da calibração referem-se aos valores médios dos ciclos de conferência (após ajuste) em cada ponto (temperatura) e estão contidos na(s) tabela(s) a seguir."
                    : "Os resultados da calibração referem-se aos valores médios de todos os ciclos em cada ponto (temperatura) e estão contidos na(s) tabela(s) a seguir."}
                </Para>,
              )
            : null,
          genericTable(job),
        ]),
      );
    }
    if (genericChartPoints(job).length > 0) {
      push(
        keep("gen:chart", [
          bar("Representação Gráfica dos Resultados"),
          node("gen:chart:svg", genericChart(job)),
        ]),
      );
    }
    push(
      keep("gen:runs", [bar("Resultados das Medições"), ...genericRuns(job)]),
      keep("gen:notes", [
        bar("Informações do resultado"),
        ...goldListUnits("gnotes", genericNotes(job)),
      ]),
    );
  }

  if (isTelemetry(job)) {
    push(keep("conclusion", [bar("Conclusão"), ...notesUnits(job)]));
  } else if (job.notes.trim() || jobPassed(job) === false) {
    push(keep("observation", [bar("Observação"), ...notesUnits(job)]));
  }

  push(
    keep("signatory", [
      bar(isTelemetry(job) ? "Signatários" : "Signatário Autorizado"),
      ...signatoryUnits(ctx),
    ]),
  );

  return units;
}
