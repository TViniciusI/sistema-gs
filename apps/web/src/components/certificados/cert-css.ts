/** CSS do certificado: reproduz o PDF do app (A4, Roboto, medidas em pt). */
export const CERT_CSS = `
@font-face{font-family:"GSRoboto";src:url("/fonts/Roboto-Regular.ttf") format("truetype");font-weight:400;font-style:normal;font-display:block}
@font-face{font-family:"GSRoboto";src:url("/fonts/Roboto-Bold.ttf") format("truetype");font-weight:700;font-style:normal;font-display:block}

.gc-portal{position:fixed;inset:0;z-index:80;display:flex;flex-direction:column;background:#4a4846;font-family:"GSRoboto",Roboto,Arial,sans-serif;color:#2B2B2B}
.gc-portal *{box-sizing:border-box}
:where(.gc-portal) :where(p,h1,h2,h3,h4){margin:0;padding:0}

.gc-bar{flex:none;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding:10px 18px;background:#2B2B2B;color:#fff;border-bottom:2px solid #E0A83A;font-family:system-ui,-apple-system,"Segoe UI",sans-serif}
.gc-bar-title{font-size:14px;font-weight:600;letter-spacing:.2px}
.gc-bar-sub{font-size:11px;color:#E0A83A;text-transform:uppercase;letter-spacing:.14em;font-weight:600}
.gc-bar-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.gc-btn{appearance:none;border:1px solid rgba(255,255,255,.28);background:transparent;color:#fff;border-radius:10px;padding:8px 14px;font-size:13px;font-weight:600;cursor:pointer;text-decoration:none}
.gc-btn:hover{background:rgba(255,255,255,.08)}
.gc-btn-gold{background:#E0A83A;border-color:#E0A83A;color:#2B2B2B}
.gc-btn-gold:hover{background:#F1A93A}
.gc-btn:disabled{opacity:.45;cursor:default}
@media (max-width:640px){.gc-bar{padding:10px 12px}.gc-bar-actions{width:100%}.gc-btn{flex:1 1 auto;text-align:center;padding:9px 10px}}

.gc-scroll{flex:1;overflow:auto;padding:24px 0 48px}
.gc-pages{display:flex;flex-direction:column;align-items:center;gap:20px;transform-origin:top center}
.gc-loading{color:#fff;text-align:center;padding:80px 0;font-family:system-ui,sans-serif;font-size:14px}

.gc-page{position:relative;flex:none;width:595.28pt;height:841.89pt;overflow:hidden;background:#FCFBF8;box-shadow:0 6px 28px rgba(0,0,0,.45);color:#2B2B2B;font-size:8.4pt;line-height:1.3156;font-family:"GSRoboto",Roboto,Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.gc-bg{position:absolute;top:0;bottom:0;object-fit:fill;display:block}
.gc-bg-l{left:0;width:12%}
.gc-bg-r{right:0;width:26%}
.gc-bg-c{position:absolute;top:0;bottom:0;left:12%;right:26%;background:#FCFBF8}

.gc-hd{position:absolute;left:56pt;top:22pt;width:427.28pt;height:52pt;display:flex;align-items:center;justify-content:space-between}
.gc-hd-l{display:flex;align-items:center;gap:10pt}
.gc-hd-l img{height:44pt;width:auto;display:block}
.gc-hd-line{width:26pt;height:1.8pt;background:#E0A83A}
.gc-hd-r{display:flex;flex-direction:column;align-items:flex-end;justify-content:center}
.gc-hd-r span{font-size:6.5pt;line-height:1.3156;font-weight:700;color:#E0A83A;letter-spacing:.55pt}
.gc-hd-r b{font-size:9.5pt;line-height:1.3156;font-weight:700;color:#2B2B2B;margin-top:1.5pt}

.gc-body{position:absolute;left:56pt;top:74pt;width:427.28pt;height:684pt;overflow:hidden}
.gc-measure{position:absolute;left:-20000px;top:0;width:427.28pt;visibility:hidden;pointer-events:none}

.gc-ft{position:absolute;left:56pt;bottom:33.4pt;width:427.28pt}
.gc-ft-bar{display:flex;align-items:center;gap:2pt;height:3.2pt}
.gc-ft-bar i{display:block;height:1.1pt;background:#E0A83A}
.gc-ft-bar i:nth-child(1){width:10pt}
.gc-ft-bar i:nth-child(2){width:16pt}
.gc-ft-bar i:nth-child(3){flex:1;height:3.2pt}
.gc-ft-row{display:flex;align-items:flex-start;gap:10pt;margin-top:6pt}
.gc-ft-addr{flex:1;font-size:7pt;line-height:1.3156;color:#6B6560}
.gc-ft-ct{text-align:right;font-size:7pt;line-height:1.3156;color:#2B2B2B}
.gc-ft-ct b{display:block;color:#2B2B2B;font-weight:700}
.gc-ft-pg{flex:none;width:28.2pt;font-size:7pt;line-height:1.3156;color:#6B6560;text-align:right;white-space:nowrap}

.gc-sec{display:flex;align-items:center;padding:6pt 0 3pt}
.gc-sec i{display:block;flex:none;width:6pt;height:15pt;background:#E0A83A}
.gc-sec b{display:block;flex:1;background:#2B2B2B;color:#E0A83A;padding:3pt 10pt 3pt 8pt;font-size:8.5pt;line-height:1.3156;font-weight:700;letter-spacing:.8pt}

.gc-title{padding:2pt 0 8pt}
.gc-dots{display:flex;gap:4pt;margin-bottom:6pt}
.gc-dots i{display:block;width:3.2pt;height:3.2pt;border-radius:1pt;background:#E0A83A}
.gc-title h1{font-size:16pt;line-height:1.3156;font-weight:700;letter-spacing:1.05pt;color:#2B2B2B}
.gc-title h2{font-size:11pt;line-height:1.3156;font-weight:700;color:#E0A83A}
.gc-title h3{font-size:9.5pt;line-height:1.3156;font-weight:700;color:#2B2B2B;margin-top:3pt}
.gc-accent{width:72pt;height:2.2pt;background:#E0A83A;margin-top:6pt}

.gc-req{padding:1pt 2pt 0;font-size:10pt;line-height:1.3156}
.gc-req b{font-size:10pt;font-weight:700;color:#2B2B2B}
.gc-req span{font-size:7.8pt;color:#E0A83A;font-weight:700;white-space:pre}

.gc-pairs{padding:2pt 2pt 2pt}
.gc-prow{display:grid;grid-template-columns:1fr 1fr;column-gap:14pt;padding-bottom:3.5pt}
.gc-kv{min-width:0;overflow-wrap:anywhere}
.gc-kv>span{display:block;font-size:6.5pt;line-height:1.3156;font-weight:700;color:#E0A83A;letter-spacing:.55pt;text-transform:uppercase}
.gc-kv p{font-size:8.4pt;line-height:1.3156;color:#2B2B2B;margin-top:1.5pt}

.gc-subsec{padding-bottom:3pt}
.gc-subsec h4{font-size:8.8pt;line-height:1.3156;font-weight:700;color:#2B2B2B;padding:0 0 1pt}
.gc-sublabel{font-size:8.5pt;line-height:1.3156;font-weight:700;color:#2B2B2B;padding:2pt 2pt 3pt}

.gc-para{font-size:8.4pt;line-height:1.3156;color:#2B2B2B;padding:2pt 2pt 3pt;text-align:left}
.gc-list{padding:0 0 0 2pt}
.gc-li{display:flex;align-items:flex-start;padding-bottom:3.8pt}
.gc-li i{display:block;flex:none;width:6pt;height:6pt;margin:2.3pt 8pt 0 0;background:#E0A83A;border-radius:1pt}
.gc-li p{flex:1;font-size:8.4pt;line-height:1.3156;color:#2B2B2B}

.gc-tw{width:100%}
.gc-t{width:100%;table-layout:fixed;border-collapse:separate;border-spacing:0;background:#fff;--gc-ln:#2E2C28}
.gc-t.gc-auto{table-layout:auto}
.gc-t td{box-shadow:inset calc(var(--gc-bw,.45pt)*-1) calc(var(--gc-bw,.45pt)*-1) 0 0 var(--gc-ln);padding:3.9pt 3.2pt;font-size:8pt;line-height:1.3156;text-align:center;vertical-align:middle;color:#2B2B2B;hyphens:manual;overflow-wrap:break-word}
.gc-t tr.gc-h td{background:#E0A83A;font-weight:700;padding:4.4pt 3.2pt;text-transform:none}
.gc-t tr.gc-u td{background:#F6F1E8;font-weight:700;font-size:7.4pt;line-height:1.3156;padding:2.6pt 3.2pt}
.gc-t tr.gc-bgrow td{background:#F4EFE6}
.gc-t tr.gc-bgwhite td{background:#fff}
.gc-t tr:first-child td{box-shadow:inset calc(var(--gc-bw,.45pt)*-1) calc(var(--gc-bw,.45pt)*-1) 0 0 var(--gc-ln),inset 0 var(--gc-bw,.45pt) 0 0 var(--gc-ln)}
.gc-t td:first-child{box-shadow:inset calc(var(--gc-bw,.45pt)*-1) calc(var(--gc-bw,.45pt)*-1) 0 0 var(--gc-ln),inset var(--gc-bw,.45pt) 0 0 0 var(--gc-ln)}
.gc-t tr:first-child td:first-child{box-shadow:inset calc(var(--gc-bw,.45pt)*-1) calc(var(--gc-bw,.45pt)*-1) 0 0 var(--gc-ln),inset 0 var(--gc-bw,.45pt) 0 0 var(--gc-ln),inset var(--gc-bw,.45pt) 0 0 0 var(--gc-ln)}
.gc-t td.gc-gold{background:#E0A83A;font-weight:700}
.gc-t td.gc-strong{font-weight:700}
.gc-t td.gc-factor-title{text-align:left;font-weight:700;padding:6pt 8pt}
.gc-t td.gc-factor-blank{height:18pt;padding:0}
.gc-t td.gc-left{text-align:left}

.gc-formula{padding:3pt 10pt;font-weight:700;color:#2B2B2B;font-size:8.4pt;line-height:1.3156}
.gc-dates{display:flex;gap:14pt}
.gc-chart{padding:0}
.gc-chart svg{display:block;width:100%;height:auto;font-family:"GSRoboto",Roboto,Arial,sans-serif}

.gc-sig-row{display:flex;gap:24pt;justify-content:center;padding-top:24pt}
.gc-sig{position:relative;display:flex;flex-direction:column;align-items:center;text-align:center;padding-top:37.75pt}
.gc-sig-row .gc-sig{padding-top:0}
.gc-sig-line{height:1.4pt;background:#E0A83A;margin-bottom:8.75pt}
.gc-sig-name{font-size:10pt;line-height:1.3156;font-weight:700;color:#2B2B2B}
.gc-sig-role{font-size:8pt;line-height:1.3156;color:#6B6560;margin-top:1.3pt}

.gc-sig-signed>:not(.gc-esig){visibility:hidden}
.gc-esig{position:absolute;left:50%;bottom:0;transform:translateX(-50%);text-align:left;white-space:nowrap;font-size:8pt;line-height:1.3;color:#2B2B2B}
.gc-esig-name{font-size:10.5pt;line-height:1.25;font-weight:700}

.gc-lay-compact .gc-t td{padding-top:3.8pt;padding-bottom:3.8pt}
.gc-lay-compact .gc-sec{padding:3pt 0 2pt}
.gc-lay-compact .gc-sec i{height:14pt}
.gc-lay-compact .gc-sec b{padding:2.5pt 10pt 2.5pt 8pt}
.gc-lay-compact .gc-title{padding:1pt 0 6.1pt}
.gc-lay-compact .gc-formula{padding:2pt 10pt 4pt}
.gc-lay-compact .gc-dots{margin-bottom:4pt}
.gc-lay-compact .gc-title h1{font-size:15pt}
.gc-lay-compact .gc-title h2{font-size:10.5pt}
.gc-lay-compact .gc-title h3{font-size:9.2pt;margin-top:2pt}
.gc-lay-compact .gc-accent{margin-top:4pt}
.gc-lay-compact .gc-pairs{padding:1pt 2pt 1pt}
.gc-lay-compact .gc-prow{padding-bottom:2pt}
.gc-lay-compact .gc-sublabel{padding:0 0 3pt}

@page{size:A4;margin:0}
@media print{
  html,body{background:#fff!important;height:auto!important;overflow:visible!important;margin:0!important;padding:0!important}
  body>*:not(.gc-portal){display:none!important}
  .gc-portal{position:static!important;display:block!important;background:#fff!important;overflow:visible!important}
  .gc-bar{display:none!important}
  .gc-scroll{overflow:visible!important;padding:0!important}
  .gc-pages{display:block!important;gap:0!important;zoom:1!important;transform:none!important}
  .gc-page{box-shadow:none!important;margin:0!important;break-after:page;page-break-after:always}
  .gc-page:last-child{break-after:auto;page-break-after:auto}
}
`;
