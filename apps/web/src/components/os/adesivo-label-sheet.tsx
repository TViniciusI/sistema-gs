import {
  labelCertificateValue,
  labelServiceTypeForItems,
  qrImageUrl,
  resolveLabelDate,
  type LabelCertItem,
  type LabelSize,
} from "@/lib/adesivo/label";
import { publicCertUrl } from "@/lib/campo-data/os-docs";

const LABEL_CSS = `
.ad-print-root{display:flex;flex-direction:column;align-items:center;gap:16px;padding:16px 0}
.ad-sheet{position:relative;background:#fff;color:#000;overflow:hidden;box-shadow:0 6px 20px rgba(0,0,0,.18);display:flex;flex-direction:column;page-break-after:always;break-after:page;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.ad-sheet:last-child{page-break-after:auto;break-after:auto}
.ad-head{background:#000;display:flex;align-items:center;flex:none}
.ad-logo{flex:1;min-width:0;height:100%;object-fit:contain;object-position:left center}
.ad-qr-wrap{background:#fff;flex:none;display:flex;align-items:center;justify-content:center}
.ad-qr{width:100%;height:100%;display:block}
.ad-body{flex:1;min-height:0;display:flex;flex-direction:column}
.ad-row{display:flex;flex-direction:column;justify-content:center;min-height:0}
.ad-label{text-transform:uppercase;letter-spacing:.04em;font-weight:400;color:#000;line-height:1.1}
.ad-value{font-weight:700;color:#000;white-space:pre-line;line-height:1.05;overflow:hidden}
.ad-rule{background:#000;flex:none}
@media print{
  .ad-print-root{padding:0;gap:0}
  .ad-sheet{box-shadow:none!important;margin:0!important}
  .no-print{display:none!important}
}
`;

export function AdesivoLabelSheet({
  groups,
  size,
  dateOverride = "",
}: {
  groups: LabelCertItem[][];
  size: LabelSize;
  dateOverride?: string;
}) {
  const s = Math.min(1.8, Math.max(0.85, size.widthMm / 40));
  const pad = 2.6 * s;
  const qrSide = 44 * s;
  const ruleH = 0.8 * s;

  return (
    <div className="ad-print-root" id="adesivo-print-root">
      <style>{LABEL_CSS}</style>
      {groups.map((items, index) => {
        const primary = items[0];
        const cert = labelCertificateValue(items);
        const serial =
          items.map((i) => i.serialNumber.trim()).find(Boolean) || "—";
        const date = resolveLabelDate(primary, dateOverride) || "—";
        const service = labelServiceTypeForItems(items);
        const qrUrl = publicCertUrl({
          number: primary.certificateNumber,
          jobId: primary.jobId,
          osId: primary.osId,
        });
        const certLines = Math.min(6, Math.max(1, items.length));
        const certFlex = 2 + certLines;
        const certValueSize =
          (items.length <= 1 ? 10.5 : items.length <= 3 ? 8.2 : 7) * s;
        return (
          <section
            key={`${primary.slotId}-${index}`}
            className="ad-sheet"
            style={{
              width: `${size.widthMm}mm`,
              height: `${size.heightMm}mm`,
            }}
          >
            <div
              className="ad-head"
              style={{ padding: `${pad}mm`, gap: `${pad}mm` }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className="ad-logo"
                src="/cert/logo_label_bw.png"
                alt="GS"
                style={{ height: `${qrSide}mm` }}
              />
              <div
                className="ad-qr-wrap"
                style={{
                  width: `${qrSide}mm`,
                  height: `${qrSide}mm`,
                  padding: `${1.6 * s}mm`,
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  className="ad-qr"
                  src={qrImageUrl(qrUrl, Math.round(qrSide * 12))}
                  alt=""
                />
              </div>
            </div>
            <div
              className="ad-body"
              style={{ padding: `${pad}mm`, gap: `${0.6 * s}mm` }}
            >
              <div className="ad-row" style={{ flex: 2 }}>
                <div
                  className="ad-value"
                  style={{
                    fontSize: `${7.2 * s}pt`,
                    letterSpacing: `${0.2 * s}pt`,
                  }}
                >
                  {service}
                </div>
              </div>
              <div
                className="ad-rule"
                style={{ height: `${ruleH}mm`, margin: `${0.6 * s}mm 0` }}
              />
              <div className="ad-row" style={{ flex: certFlex }}>
                <div
                  className="ad-label"
                  style={{ fontSize: `${5.2 * s}pt` }}
                >
                  {items.length > 1
                    ? "Nº dos certificados"
                    : "Nº do certificado"}
                </div>
                <div
                  className="ad-value"
                  style={{ fontSize: `${certValueSize}pt` }}
                >
                  {cert || "—"}
                </div>
              </div>
              <div
                className="ad-rule"
                style={{ height: `${ruleH}mm`, margin: `${0.6 * s}mm 0` }}
              />
              <div className="ad-row" style={{ flex: 3 }}>
                <div
                  className="ad-label"
                  style={{ fontSize: `${5.2 * s}pt` }}
                >
                  Nº de série
                </div>
                <div
                  className="ad-value"
                  style={{ fontSize: `${9 * s}pt` }}
                >
                  {serial}
                </div>
              </div>
              <div
                className="ad-rule"
                style={{ height: `${ruleH}mm`, margin: `${0.6 * s}mm 0` }}
              />
              <div className="ad-row" style={{ flex: 3 }}>
                <div
                  className="ad-label"
                  style={{ fontSize: `${5.2 * s}pt` }}
                >
                  Data da calibração
                </div>
                <div
                  className="ad-value"
                  style={{ fontSize: `${9 * s}pt` }}
                >
                  {date}
                </div>
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}
