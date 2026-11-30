import { Fragment, type CSSProperties, type ReactNode } from "react";
import { gsCertPrint, softBreak } from "@/lib/certificado/format";
import { formatBrNumber } from "@/lib/certificado/math";
import type {
  ColSpec,
  HeadRowSpec,
  TableCell,
  TableRowSpec,
  TableUnit,
} from "./cert-types";

export const CONTENT_WIDTH_PT = 427.28;

/** Altura de linha equivalente ao PDF do app: fonte × 1,17 + lineSpacing (pt). */
export function textStyle(size: number, spacing = 0): CSSProperties {
  return {
    fontSize: `${size}pt`,
    lineHeight: `${(size * 1.3156 + spacing).toFixed(2)}pt`,
  };
}

export function SectionBar({ title }: { title: string }) {
  return (
    <div className="gc-sec">
      <i />
      <b>{title.toUpperCase()}</b>
    </div>
  );
}

export function Kv({ label, value }: { label: string; value: string }) {
  return (
    <div className="gc-kv">
      <span>{label.toUpperCase()}</span>
      <p>{keepHyphenated(value)}</p>
    </div>
  );
}

export function keepHyphenated(value: string): ReactNode {
  return value.split(/(\s+)/).map((token, i) =>
    /\S-\S/.test(token) ? (
      <span key={i} style={{ whiteSpace: "nowrap" }}>
        {token}
      </span>
    ) : (
      token
    ),
  );
}

/** O app só quebra linhas em espaços; evita que o navegador quebre depois de hífen. */
export function keepHyphenatedNode(node: ReactNode): ReactNode {
  if (typeof node === "string") return keepHyphenated(node);
  if (Array.isArray(node))
    return node.map((item, i) => (
      <Fragment key={i}>{keepHyphenatedNode(item)}</Fragment>
    ));
  return node;
}

export type Pair = readonly [string, string];

export function visiblePairs(pairs: readonly Pair[]): [string, string][] {
  const out: [string, string][] = [];
  for (const [label, value] of pairs) {
    const printable = gsCertPrint(value);
    if (printable) out.push([label, printable]);
  }
  return out;
}

export function Pairs({ pairs }: { pairs: readonly Pair[] }) {
  const visible = visiblePairs(pairs);
  if (visible.length === 0) return <div />;
  const rows: [string, string][][] = [];
  for (let i = 0; i < visible.length; i += 2) {
    rows.push(visible.slice(i, i + 2));
  }
  return (
    <div className="gc-pairs">
      {rows.map((row, index) => (
        <div className="gc-prow" key={index}>
          <Kv label={row[0][0]} value={row[0][1]} />
          {row[1] ? <Kv label={row[1][0]} value={row[1][1]} /> : <div />}
        </div>
      ))}
    </div>
  );
}

export function GoldList({ items }: { items: string[] }) {
  return (
    <div className="gc-list">
      {items.map((item, index) => (
        <div className="gc-li" key={index}>
          <i />
          <p style={textStyle(8.4, 1.25)}>{keepHyphenated(item)}</p>
        </div>
      ))}
    </div>
  );
}

export function Para({
  children,
  size = 8.2,
  spacing = 1.25,
  className,
  style,
}: {
  children: ReactNode;
  size?: number;
  spacing?: number;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <p
      className={className}
      style={{ ...textStyle(size, spacing), margin: 0, ...style }}
    >
      {keepHyphenatedNode(children)}
    </p>
  );
}

export function DocTitle({
  title,
  subtitle,
  number,
}: {
  title: string;
  subtitle: string;
  number: string;
}) {
  return (
    <div className="gc-title">
      <div className="gc-dots">
        <i />
        <i />
        <i />
      </div>
      <h1>{title}</h1>
      <h2>{subtitle}</h2>
      {number.trim() ? <h3>Certificado Nº: {number.trim()}</h3> : null}
      <div className="gc-accent" />
    </div>
  );
}

export function LabeledLine({
  label,
  value,
  bottom,
}: {
  label: string;
  value: string;
  bottom: number;
}) {
  return (
    <p className="gc-req" style={{ paddingBottom: `${bottom}pt` }}>
      <span>{label}</span>
      <b>{value}</b>
    </p>
  );
}

export function SubSection({
  title,
  pairs,
}: {
  title: string;
  pairs: readonly Pair[];
}) {
  const visible = visiblePairs(pairs);
  if (visible.length === 0) return <div />;
  return (
    <div className="gc-subsec">
      <h4>{title}</h4>
      <Pairs pairs={visible} />
    </div>
  );
}

export function SubHeading({
  children,
  size = 8.5,
}: {
  children: ReactNode;
  size?: number;
}) {
  return (
    <p
      className="gc-sublabel"
      style={{ ...textStyle(size), fontSize: `${size}pt` }}
    >
      {children}
    </p>
  );
}

export type ColHead = { title: string; unit?: string };

export function headRows(columns: ColHead[]): HeadRowSpec[] {
  const hasUnits = columns.some((c) => (c.unit ?? "").trim() !== "");
  const rows: HeadRowSpec[] = [
    { kind: "head", cells: columns.map((c) => c.title) },
  ];
  if (hasUnits) {
    rows.push({
      kind: "unit",
      cells: columns.map((c) =>
        (c.unit ?? "").trim() === "" ? "—" : (c.unit ?? "").trim(),
      ),
    });
  }
  return rows;
}

export function makeTable(args: {
  key: string;
  cols: (number | { pt: number })[] | "auto";
  columns: ColHead[];
  rows: { key?: string; cells: TableCell[]; bg?: TableRowSpec["bg"] }[];
  border?: number;
  padTop?: number;
  padBottom?: number;
  cls?: string;
}): TableUnit {
  return {
    t: "table",
    key: args.key,
    auto: args.cols === "auto",
    cols:
      args.cols === "auto"
        ? args.columns.map(() => ({ flex: 1 }))
        : args.cols.map((col) =>
            typeof col === "number" ? { flex: col } : { pt: col.pt },
          ),
    head: headRows(args.columns),
    rows: args.rows.map((row, index) => ({
      key: row.key ?? `${args.key}-r${index}`,
      cells: row.cells,
      bg: row.bg,
    })),
    border: args.border ?? 0.45,
    padTop: args.padTop,
    padBottom: args.padBottom,
    cls: args.cls,
  };
}

function columnWidths(cols: ColSpec[]): string[] {
  const fixed = cols.reduce((sum, col) => sum + (col.pt ?? 0), 0);
  const flexTotal = cols.reduce(
    (sum, col) => sum + (col.pt === undefined ? (col.flex ?? 1) : 0),
    0,
  );
  const rest = Math.max(CONTENT_WIDTH_PT - fixed, 10);
  return cols.map((col) => {
    const pt =
      col.pt !== undefined
        ? col.pt
        : (rest * (col.flex ?? 1)) / (flexTotal || 1);
    return `${((pt / CONTENT_WIDTH_PT) * 100).toFixed(4)}%`;
  });
}

function cellParts(cell: TableCell): { content: ReactNode; cls?: string } {
  if (typeof cell === "string") return { content: cell };
  return { content: cell.c, cls: cell.cls };
}

export type TableViewProps = {
  unit: TableUnit;
  from?: number;
  to?: number;
  withHead?: boolean;
  withPadTop?: boolean;
  withPadBottom?: boolean;
  measure?: boolean;
  widths?: string[];
};

export function TableView({
  unit,
  from = 0,
  to = unit.rows.length,
  withHead = true,
  withPadTop = true,
  withPadBottom = true,
  measure = false,
  widths: widthsOverride,
}: TableViewProps) {
  const autoLayout = unit.auto && !widthsOverride;
  const widths = widthsOverride ?? columnWidths(unit.cols);
  const rows = unit.rows.slice(from, to);
  const style = {
    paddingTop: withPadTop && unit.padTop ? `${unit.padTop}pt` : undefined,
    paddingBottom:
      withPadBottom && unit.padBottom ? `${unit.padBottom}pt` : undefined,
    "--gc-bw": `${unit.border ?? 0.45}pt`,
  } as CSSProperties;
  return (
    <div
      className="gc-tw"
      style={style}
      data-tw={measure ? unit.key : undefined}
    >
      <table
        className={`gc-t ${autoLayout ? "gc-auto" : ""} ${unit.cls ?? ""}`}
      >
        {autoLayout ? null : (
          <colgroup>
            {widths.map((w, index) => (
              <col key={index} style={{ width: w }} />
            ))}
          </colgroup>
        )}
        {withHead && unit.head.length > 0 ? (
          <thead data-th={measure ? unit.key : undefined}>
            {unit.head.map((row, ri) => (
              <tr key={ri} className={row.kind === "head" ? "gc-h" : "gc-u"}>
                {row.cells.map((cell, ci) => {
                  const { content, cls } = cellParts(cell);
                  return (
                    <td key={ci} className={cls}>
                      {row.kind === "head" && typeof content === "string"
                        ? softBreak(content)
                        : content}
                    </td>
                  );
                })}
              </tr>
            ))}
          </thead>
        ) : null}
        <tbody>
          {rows.map((row, ri) => (
            <tr
              key={row.key}
              className={
                row.bg === "row"
                  ? "gc-bgrow"
                  : row.bg === "white"
                    ? "gc-bgwhite"
                    : undefined
              }
              data-tr={measure ? `${unit.key}::${from + ri}` : undefined}
            >
              {row.cells.map((cell, ci) => {
                const { content, cls } = cellParts(cell);
                return (
                  <td key={ci} className={cls}>
                    {content}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const ROBOTO_ADVANCE = [
  507, 527, 655, 1261, 1150, 1500, 1273, 357, 700, 712, 882, 1161, 402, 565,
  539, 844, 1150, 1150, 1150, 1150, 1150, 1150, 1150, 1150, 1150, 1150, 496,
  433, 1041, 1124, 1070, 967, 1839, 1336, 1275, 1333, 1343, 1164, 1132, 1395,
  1460, 557, 1130, 1284, 1102, 1788, 1460, 1408, 1292, 1408, 1261, 1215, 1222,
  1328, 1303, 1817, 1284, 1230, 1226, 543, 840, 543, 856, 924, 633, 1114, 1149,
  1072, 1155, 1085, 711, 1149, 1128, 497, 489, 1038, 497, 1795, 1130, 1168,
  1149, 1164, 693, 1056, 669, 1129, 992, 1539, 1015, 969, 1015, 693, 499, 693,
  1393,
];

/** Largura de um texto em Roboto Regular (avanços de 2048 unidades; sem kerning). */
function textWidthPt(text: string, size: number): number {
  let units = 0;
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    units += ROBOTO_ADVANCE[code - 32] ?? 1150;
  }
  return (units * size) / 2048;
}

export function LineChart({
  points,
  xTicks,
  yTicks,
  xLabel,
  yLabel,
  xFormat,
}: {
  points: { x: number; y: number }[];
  xTicks: number[];
  yTicks: number[];
  xLabel: string;
  yLabel: string;
  xFormat?: (value: number) => string;
}) {
  const width = CONTENT_WIDTH_PT;
  const height = 168;
  const fx = xFormat ?? ((v: number) => formatBrNumber(v, 1));
  const yLabels = yTicks.map((t) => formatBrNumber(t, 2));
  const plotLeft =
    6 +
    textWidthPt(yLabel, 7) +
    4 +
    Math.max(...yLabels.map((t) => textWidthPt(t, 12))) +
    10;
  const plotRight = width - 8;
  const plotTop = 8;
  const plotBottom = 132.94;
  const yTopTick = plotTop + 11.29;
  const xLastTick =
    plotRight - textWidthPt(fx(xTicks[xTicks.length - 1]), 12) / 2;
  const xMin = xTicks[0];
  const xMax = xTicks[xTicks.length - 1];
  const yMin = yTicks[0];
  const yMax = yTicks[yTicks.length - 1];
  const sx = (x: number) =>
    plotLeft + ((x - xMin) / (xMax - xMin || 1)) * (xLastTick - plotLeft);
  const sy = (y: number) =>
    plotBottom - ((y - yMin) / (yMax - yMin || 1)) * (plotBottom - yTopTick);
  const path = points
    .map(
      (p, i) =>
        `${i === 0 ? "M" : "L"}${sx(p.x).toFixed(2)} ${sy(p.y).toFixed(2)}`,
    )
    .join(" ");
  const grid = "#9E9E9E";
  return (
    <div className="gc-chart">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        role="img"
        aria-label={`${yLabel} por ${xLabel}`}
      >
        <rect
          x={0.3}
          y={0.3}
          width={width - 0.6}
          height={height - 0.6}
          fill="#fff"
          stroke="#2E2C28"
          strokeWidth="0.6"
        />
        {yTicks.slice(1).map((tick) => (
          <line
            key={`gy${tick}`}
            x1={plotLeft}
            x2={plotRight}
            y1={sy(tick)}
            y2={sy(tick)}
            stroke={grid}
            strokeWidth="0.5"
          />
        ))}
        {xTicks.slice(1).map((tick) => (
          <line
            key={`gx${tick}`}
            x1={sx(tick)}
            x2={sx(tick)}
            y1={plotTop}
            y2={plotBottom}
            stroke={grid}
            strokeWidth="0.5"
          />
        ))}
        <path
          d={path}
          fill="none"
          stroke="#E0A83A"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        {points.map((p, i) => (
          <circle key={i} cx={sx(p.x)} cy={sy(p.y)} r="4" fill="#E0A83A" />
        ))}
        <path
          d={`M${plotLeft} ${plotTop}V${plotBottom}H${plotRight}${yTicks
            .map((t) => `M${plotLeft - 5} ${sy(t)}H${plotLeft}`)
            .join(
              "",
            )}${xTicks.map((t) => `M${sx(t)} ${plotBottom}V${plotBottom + 2}`).join("")}`}
          fill="none"
          stroke="#000"
          strokeWidth="1"
        />
        {yTicks.map((tick) => (
          <text
            key={`ty${tick}`}
            x={plotLeft - 10}
            y={sy(tick) + 4.65}
            textAnchor="end"
            fontSize="12"
            fill="#000"
          >
            {formatBrNumber(tick, 2)}
          </text>
        ))}
        {xTicks.map((tick) => (
          <text
            key={`tx${tick}`}
            x={sx(tick)}
            y={plotBottom + 14.6}
            textAnchor="middle"
            fontSize="12"
            fill="#000"
          >
            {fx(tick)}
          </text>
        ))}
        <text x={6} y={82.1} fontSize="7" fill="#6B6560">
          {yLabel}
        </text>
        <text
          x={212.6}
          y={162.1}
          textAnchor="middle"
          fontSize="7"
          fill="#6B6560"
        >
          {xLabel}
        </text>
      </svg>
    </div>
  );
}

export function SignatureBlock({
  name,
  role,
  narrow = false,
}: {
  name: string;
  role: string;
  narrow?: boolean;
}) {
  return (
    <div className="gc-sig">
      <div
        className="gc-sig-line"
        style={{ width: narrow ? "180pt" : "240pt" }}
      />
      <p className="gc-sig-name">{name}</p>
      <p className="gc-sig-role">{role}</p>
    </div>
  );
}
