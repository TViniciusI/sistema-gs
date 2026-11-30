import Image from "next/image";
import {
  formatCalibNumber,
  formatPercent,
  type CalibWorkbench,
} from "@/lib/campo-data/calib-results";

export type CertificadoImpressoMeta = {
  certificateNumber: string;
  kindLabel: string;
  osNumber: string;
  clientName: string;
  requester: string;
  issueDate: string;
};

const PRINT_CSS = `
.cert-sheet { background: #fff; color: #0c1f33; max-width: 194mm; margin: 0 auto; font-size: 10pt; }
.cert-table { width: 100%; border-collapse: collapse; }
.cert-table > tbody > tr > td { padding: 0; vertical-align: top; }
.cert-foot { font-size: 7.5pt; color: #5c6570; border-top: 1px solid #c59e39; padding-top: 2mm; display: flex; justify-content: space-between; }
.cert-bar { background: #0c1f33; color: #f4f0e6; font-size: 8.5pt; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; padding: 1.6mm 3mm; margin: 5mm 0 2.5mm; break-after: avoid; }
.cert-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 2mm 4mm; }
.cert-field span { display: block; font-size: 7pt; text-transform: uppercase; letter-spacing: .08em; color: #8a6d24; }
.cert-field strong { display: block; font-size: 9.5pt; font-weight: 600; }
.cert-block { break-inside: avoid; }
.cert-table-grid { width: 100%; border-collapse: collapse; font-size: 8.5pt; margin-top: 2mm; }
.cert-table-grid th { text-align: left; background: #f4f0e6; border-bottom: 1px solid #c59e39; padding: 1.2mm 2mm; font-size: 7.5pt; text-transform: uppercase; letter-spacing: .06em; color: #16324d; }
.cert-table-grid td { padding: 1.2mm 2mm; border-bottom: 1px solid #e6dfcc; }
.cert-note { font-size: 8.5pt; line-height: 1.5; margin: 1mm 0; }
@page { size: A4; margin: 12mm 12mm 14mm 12mm; }
@media print {
  html, body { background: #fff !important; }
  body * { visibility: hidden; }
  .cert-sheet, .cert-sheet * { visibility: visible; }
  .cert-sheet { position: absolute; left: 0; top: 0; width: 100%; background: #fff; }
  .cert-sheet { max-width: none; }
  .cert-bar { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .cert-table-grid th { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .cert-table-grid tr { break-inside: avoid; }
}
`;

function Field({ label, value }: { label: string; value?: string }) {
  const v = (value || "").trim();
  if (!v) return null;
  return (
    <div className="cert-field">
      <span>{label}</span>
      <strong>{v}</strong>
    </div>
  );
}

function Bar({ children }: { children: string }) {
  return <div className="cert-bar">{children}</div>;
}

export function CertificadoImpresso({
  data,
  meta,
}: {
  data: CalibWorkbench;
  meta: CertificadoImpressoMeta;
}) {
  const hasResults =
    Boolean(
      data.meterKFactorFound ||
      data.meterKFactorLeft ||
      data.measurementUncertainty,
    ) ||
    data.flowDetails.length > 0 ||
    data.genericPoints.length > 0;

  return (
    <article className="cert-sheet">
      <style dangerouslySetInnerHTML={{ __html: PRINT_CSS }} />
      <table className="cert-table">
        <tfoot>
          <tr>
            <td>
              <div className="cert-foot">
                <span>
                  GS Soluções Técnicas · Certificado nº {meta.certificateNumber}
                </span>
                <span>OS GS {meta.osNumber}</span>
              </div>
            </td>
          </tr>
        </tfoot>
        <tbody>
          <tr>
            <td>
              <div className="flex items-start justify-between gap-6 border-b-2 border-brass pb-4">
                <div>
                  <Image
                    src="/logo-black.svg"
                    alt="GS Soluções Técnicas"
                    width={48}
                    height={45}
                    unoptimized
                  />
                </div>
                <div className="text-right">
                  <p className="text-[8pt] font-semibold uppercase tracking-[0.2em] text-brass">
                    {meta.kindLabel}
                  </p>
                  <h1 className="font-serif text-[20pt] leading-tight text-navy">
                    Certificado de calibração
                  </h1>
                  <p className="mt-1 text-[9.5pt]">
                    Nº <strong>{meta.certificateNumber}</strong> · OS GS{" "}
                    {meta.osNumber}
                  </p>
                  <p className="text-[8.5pt] text-navy/60">
                    Emissão {meta.issueDate}
                  </p>
                </div>
              </div>

              <Bar>Dados do cliente</Bar>
              <div className="cert-grid">
                <Field
                  label="Cliente"
                  value={meta.clientName || data.clientName}
                />
                <Field label="Solicitante" value={meta.requester} />
                <Field label="Local" value={data.site} />
                <Field label="Técnico" value={data.technicianName} />
              </div>

              <Bar>Características do instrumento calibrado</Bar>
              <div className="cert-grid">
                <Field label="Tipo" value={data.equipmentType || data.kind} />
                <Field label="TAG" value={data.equipmentTag} />
                <Field
                  label="Princípio de funcionamento"
                  value={data.workingPrinciple}
                />
                <Field label="Fabricante" value={data.manufacturer} />
                <Field label="Modelo" value={data.model} />
                <Field label="Nº de série" value={data.serialNumber} />
                <Field label="Unidade de medida" value={data.measurementUnit} />
              </div>

              <Bar>Condições da calibração</Bar>
              <div className="cert-grid">
                <Field label="Procedimento" value={data.procedure} />
                <Field
                  label="Data da calibração"
                  value={data.calibrationDate}
                />
                <Field
                  label="Próxima calibração"
                  value={data.nextCalibrationDate}
                />
                <Field
                  label="Temperatura ambiente"
                  value={data.ambientTemp && `${data.ambientTemp} °C`}
                />
                <Field
                  label="Umidade relativa"
                  value={data.humidity && `${data.humidity} %UR`}
                />
                <Field label="Pressão" value={data.pressure} />
                <Field label="Fluido" value={data.fluid} />
                <Field label="Densidade do fluido" value={data.fluidDensity} />
                <Field
                  label="Viscosidade do fluido"
                  value={data.fluidViscosity}
                />
                <Field
                  label="Temperatura do produto"
                  value={
                    data.productTemperature && `${data.productTemperature} °C`
                  }
                />
              </div>

              {data.standards.length > 0 ? (
                <div className="cert-block">
                  <Bar>Padrões utilizados</Bar>
                  <table className="cert-table-grid">
                    <thead>
                      <tr>
                        <th>Padrão</th>
                        <th>Descrição</th>
                        <th>Nº de série</th>
                        <th>Certificado</th>
                        <th>Validade</th>
                        <th>Incerteza</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.standards.map((std) => (
                        <tr key={std.id}>
                          <td>{std.tag || "—"}</td>
                          <td>
                            {[std.description, std.manufacturer, std.model]
                              .filter(Boolean)
                              .join(" ") || "—"}
                          </td>
                          <td>{std.serialNumber || "—"}</td>
                          <td>{std.certificate || "—"}</td>
                          <td>{std.validity || "—"}</td>
                          <td>
                            {std.uncertainty
                              ? `${std.uncertainty.startsWith("±") ? "" : "±"}${std.uncertainty}${std.coverageK ? ` (k=${std.coverageK})` : ""}`
                              : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}

              {hasResults ? (
                <div className="cert-block">
                  <Bar>Resultados da calibração</Bar>
                  <div className="cert-grid">
                    <Field
                      label="Fator K encontrado"
                      value={data.meterKFactorFound}
                    />
                    <Field
                      label="Fator K deixado"
                      value={data.meterKFactorLeft}
                    />
                    <Field
                      label="Incerteza expandida (U)"
                      value={
                        data.measurementUncertainty
                          ? data.measurementUncertainty.includes("%")
                            ? data.measurementUncertainty
                            : `${data.measurementUncertainty} %`
                          : ""
                      }
                    />
                    <Field
                      label="Fator de abrangência"
                      value={[
                        data.coverageFactor && `k=${data.coverageFactor}`,
                        data.effectiveDof && `ν_eff=${data.effectiveDof}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    />
                    <Field
                      label="Linearidade entre vazões"
                      value={
                        data.linearityPct != null
                          ? formatPercent(data.linearityPct, 3)
                          : ""
                      }
                    />
                  </div>
                </div>
              ) : null}

              {data.flowDetails.map((point) => (
                <div key={point.id} className="cert-block">
                  <Bar>{`${point.label} · vazão ${
                    point.flowRate == null
                      ? "—"
                      : `${formatCalibNumber(point.flowRate, 2)} ${point.flowUnit}`
                  }`}</Bar>
                  <div className="cert-grid">
                    <Field
                      label="Mf antigo"
                      value={formatCalibNumber(point.oldMeterFactor, 6)}
                    />
                    <Field
                      label="Mf médio"
                      value={formatCalibNumber(point.meanMf, 6)}
                    />
                    <Field
                      label="Repetibilidade"
                      value={formatPercent(point.repeatabilityPct, 3)}
                    />
                    <Field
                      label="Novo fator"
                      value={formatCalibNumber(point.suggestedFactor, 6)}
                    />
                  </div>
                  {point.verification.length > 0 ? (
                    <table className="cert-table-grid">
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Volume padrão</th>
                          <th>Volume instrumento</th>
                          <th>Densidade</th>
                          <th>T (°C)</th>
                          <th>Mf</th>
                          <th>Erro %</th>
                        </tr>
                      </thead>
                      <tbody>
                        {point.verification.map((run, i) => (
                          <tr key={run.id}>
                            <td>{i + 1}</td>
                            <td>{formatCalibNumber(run.standardVolume, 4)}</td>
                            <td>{formatCalibNumber(run.objectVolume, 4)}</td>
                            <td>{formatCalibNumber(run.density, 4)}</td>
                            <td>{formatCalibNumber(run.temperature, 2)}</td>
                            <td>{formatCalibNumber(run.meterFactor, 6)}</td>
                            <td>{formatPercent(run.errorPct, 3)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : null}
                </div>
              ))}

              {data.genericPoints.length > 0 ? (
                <div className="cert-block">
                  <Bar>Pontos e ciclos</Bar>
                  <table className="cert-table-grid">
                    <thead>
                      <tr>
                        <th>Ponto</th>
                        <th>Fator antigo</th>
                        <th>Novo valor</th>
                        <th>Leituras</th>
                        <th>Tipo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.genericPoints.map((row) => (
                        <tr key={row.id}>
                          <td>{row.label}</td>
                          <td>{row.oldFactor}</td>
                          <td>{row.newValue}</td>
                          <td>{`${row.cyclesFilled}/${row.cyclesTotal}`}</td>
                          <td>
                            {row.isConference ? "Conferência" : "Verificação"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}

              <Bar>Observações</Bar>
              <p className="cert-note">
                Os resultados apresentados neste certificado são válidos
                exclusivamente para o objeto verificado, não sendo extensivos a
                quaisquer lotes, mesmo que similares.
              </p>
              <p className="cert-note">
                Os resultados acima são válidos nas condições de calibração.
              </p>
              <p className="cert-note">
                Não é permitida a reprodução parcial deste documento.
              </p>

              <div className="cert-block mt-12 w-1/2 text-center">
                <div className="mx-auto mb-1 w-3/4 border-t border-navy"></div>
                <p className="text-[9pt] font-semibold">
                  {data.technicianName || "Signatário autorizado"}
                </p>
                <p className="text-[8pt] text-navy/60">Signatário autorizado</p>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </article>
  );
}
