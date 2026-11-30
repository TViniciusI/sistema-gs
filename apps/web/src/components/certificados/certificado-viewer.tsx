"use client";

import Link from "next/link";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import {
  DEFAULT_TECHNICIAN_CARGO,
  GS_COMPANY,
  foldKey,
} from "@/lib/certificado/format";
import type { CertClient } from "@/lib/certificado/context";
import type { CalibrationJob } from "@/lib/certificado/job";
import { buildUnits } from "./cert-build";
import { CERT_CSS } from "./cert-css";
import type { CertificateMeta, NodeUnit, TableUnit, Unit } from "./cert-types";
import { TableView } from "./cert-ui";

const PX_PER_PT = 96 / 72;
const BODY_PX = 684 * PX_PER_PT;
const EPS = 0.75;

type Leaf = { id: string; unit: NodeUnit | TableUnit };
type Top = { t: "leaf"; leaf: Leaf } | { t: "keep"; leaves: Leaf[] };

type TableMetrics = {
  padTop: number;
  padBottom: number;
  base: number;
  head: number;
  rows: number[];
};
type LeafMetrics = { h: number; table?: TableMetrics };

type PageItem =
  | { kind: "leaf"; leaf: Leaf }
  | { kind: "group"; leaves: Leaf[] }
  | {
      kind: "slice";
      leaf: Leaf & { unit: TableUnit };
      from: number;
      to: number;
      first: boolean;
      last: boolean;
    };

function collectLeaves(
  units: Unit[],
  make: (u: NodeUnit | TableUnit) => Leaf,
): Leaf[] {
  const out: Leaf[] = [];
  for (const unit of units) {
    if (unit.t === "keep") out.push(...collectLeaves(unit.units, make));
    else out.push(make(unit));
  }
  return out;
}

function flatten(units: Unit[]): Top[] {
  let n = 0;
  const make = (u: NodeUnit | TableUnit): Leaf => ({
    id: `${n++}:${u.key}`,
    unit: u,
  });
  return units.map((unit): Top => {
    if (unit.t === "keep")
      return { t: "keep", leaves: collectLeaves(unit.units, make) };
    return { t: "leaf", leaf: make(unit) };
  });
}

function isTable(leaf: Leaf): leaf is Leaf & { unit: TableUnit } {
  return leaf.unit.t === "table";
}

function renderLeaf(
  leaf: Leaf,
  widths: Record<string, string[]>,
  measure: boolean,
) {
  const unit = leaf.unit;
  if (unit.t === "node") {
    return (
      <div key={leaf.id} className="gc-leaf" style={{ display: "flow-root" }}>
        {unit.node}
      </div>
    );
  }
  return (
    <div key={leaf.id} className="gc-leaf" style={{ display: "flow-root" }}>
      <TableView unit={unit} measure={measure} widths={widths[leaf.id]} />
    </div>
  );
}

function measureWidths(
  host: HTMLElement,
  leaves: Leaf[],
): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  leaves.forEach((leaf, index) => {
    if (leaf.unit.t !== "table" || !leaf.unit.auto) return;
    const el = host.children[index] as HTMLElement | undefined;
    const table = el?.querySelector("table");
    const firstRow = table?.querySelector("tr");
    if (!table || !firstRow) return;
    const total = table.getBoundingClientRect().width || 1;
    const cells = Array.from(firstRow.children) as HTMLElement[];
    out[leaf.id] = cells.map(
      (cell) =>
        `${((cell.getBoundingClientRect().width / total) * 100).toFixed(4)}%`,
    );
  });
  return out;
}

function measureHeights(
  host: HTMLElement,
  leaves: Leaf[],
): Map<string, LeafMetrics> {
  const out = new Map<string, LeafMetrics>();
  leaves.forEach((leaf, index) => {
    const el = host.children[index] as HTMLElement | undefined;
    if (!el) return;
    const h = el.getBoundingClientRect().height;
    if (leaf.unit.t !== "table") {
      out.set(leaf.id, { h });
      return;
    }
    const table = el.querySelector("table");
    const thead = el.querySelector("thead");
    const rows = Array.from(el.querySelectorAll("tbody > tr")).map(
      (tr) => tr.getBoundingClientRect().height,
    );
    const tableH = table?.getBoundingClientRect().height ?? 0;
    const head = thead?.getBoundingClientRect().height ?? 0;
    const sum = rows.reduce((a, b) => a + b, 0);
    out.set(leaf.id, {
      h,
      table: {
        padTop: (leaf.unit.padTop ?? 0) * PX_PER_PT,
        padBottom: (leaf.unit.padBottom ?? 0) * PX_PER_PT,
        base: Math.max(tableH - head - sum, 0),
        head,
        rows,
      },
    });
  });
  return out;
}

function paginate(
  tops: Top[],
  metrics: Map<string, LeafMetrics>,
): PageItem[][] {
  const hOf = (leaf: Leaf) => metrics.get(leaf.id)?.h ?? 0;

  const expanded: Top[] = [];
  for (const top of tops) {
    if (top.t === "keep") {
      const total = top.leaves.reduce((s, l) => s + hOf(l), 0);
      if (total <= BODY_PX) {
        expanded.push(top);
        continue;
      }
      for (const leaf of top.leaves) expanded.push({ t: "leaf", leaf });
      continue;
    }
    expanded.push(top);
  }

  const firstPiece = (top: Top): number => {
    if (top.t === "keep") return top.leaves.reduce((s, l) => s + hOf(l), 0);
    const m = metrics.get(top.leaf.id);
    if (!m) return 0;
    if (!m.table || m.table.rows.length === 0) return m.h;
    const { padTop, padBottom, base, head, rows } = m.table;
    return padTop + base + head + rows[0] + (rows.length === 1 ? padBottom : 0);
  };

  const pages: PageItem[][] = [];
  let cur: PageItem[] = [];
  let used = 0;
  const newPage = () => {
    pages.push(cur);
    cur = [];
    used = 0;
  };

  for (let i = 0; i < expanded.length; i++) {
    const top = expanded[i];
    let need = firstPiece(top);
    if (
      top.t === "leaf" &&
      top.leaf.unit.t === "node" &&
      top.leaf.unit.keepNext &&
      expanded[i + 1]
    ) {
      need += firstPiece(expanded[i + 1]);
    }
    if (used + need > BODY_PX + EPS && cur.length > 0) newPage();

    if (top.t === "keep") {
      cur.push({ kind: "group", leaves: top.leaves });
      used += firstPiece(top);
      continue;
    }
    const m = metrics.get(top.leaf.id);
    if (!m) continue;
    if (!m.table || !isTable(top.leaf) || m.table.rows.length === 0) {
      cur.push({ kind: "leaf", leaf: top.leaf });
      used += m.h;
      continue;
    }

    const leaf = top.leaf;
    const { padTop, padBottom, base, head, rows } = m.table;
    let r = 0;
    let first = true;
    while (r < rows.length) {
      const avail = BODY_PX - used + EPS;
      const fixed = (first ? padTop : 0) + base + head;
      let k = 0;
      let sum = fixed;
      while (r + k < rows.length && sum + rows[r + k] <= avail) {
        sum += rows[r + k];
        k++;
      }
      if (r + k === rows.length && k > 1 && sum + padBottom > avail) {
        sum -= rows[r + k - 1];
        k--;
      }
      if (k === 0) {
        if (cur.length > 0) {
          newPage();
          continue;
        }
        k = 1;
        sum = fixed + rows[r];
      }
      const last = r + k === rows.length;
      cur.push({ kind: "slice", leaf, from: r, to: r + k, first, last });
      used += sum + (last ? padBottom : 0);
      r += k;
      first = false;
      if (r < rows.length) newPage();
    }
  }
  if (cur.length > 0) pages.push(cur);
  return pages;
}

function PageFrame({
  items,
  index,
  total,
  meta,
  widths,
}: {
  items: PageItem[];
  index: number;
  total: number;
  meta: CertificateMeta;
  widths: Record<string, string[]>;
}) {
  return (
    <section className="gc-page" data-page={index + 1}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="gc-bg gc-bg-l" src="/cert/inner_left.jpg" alt="" />
      <div className="gc-bg-c" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="gc-bg gc-bg-r" src="/cert/inner_right.jpg" alt="" />

      <div className="gc-hd">
        <div className="gc-hd-l">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/cert/logo_gold_hd.png" alt="GS Soluções Técnicas" />
          <div className="gc-hd-line" />
        </div>
        {meta.date ? (
          <div className="gc-hd-r">
            <span>DATA DA CALIBRAÇÃO</span>
            <b>{meta.date}</b>
          </div>
        ) : null}
      </div>

      <div className="gc-body">
        {items.map((item, i) => {
          if (item.kind === "leaf") return renderLeaf(item.leaf, widths, false);
          if (item.kind === "group") {
            return (
              <div key={`g${i}`} style={{ display: "flow-root" }}>
                {item.leaves.map((leaf) => renderLeaf(leaf, widths, false))}
              </div>
            );
          }
          return (
            <div key={`s${i}`} style={{ display: "flow-root" }}>
              <TableView
                unit={item.leaf.unit}
                from={item.from}
                to={item.to}
                withHead
                withPadTop={item.first}
                withPadBottom={item.last}
                widths={widths[item.leaf.id]}
              />
            </div>
          );
        })}
      </div>

      <div className="gc-ft">
        <div className="gc-ft-bar">
          <i />
          <i />
          <i />
        </div>
        <div className="gc-ft-row">
          <div className="gc-ft-addr">{GS_COMPANY.address}</div>
          <div className="gc-ft-ct">
            <div>{GS_COMPANY.phone}</div>
            <div>{GS_COMPANY.email}</div>
            <div>{GS_COMPANY.site}</div>
            <b>CNPJ: {GS_COMPANY.cnpj}</b>
          </div>
          <div className="gc-ft-pg">
            Página {index + 1}
            <br />
            de {total}
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Os PDFs de referência do app têm dois espaçamentos: o volumétrico (mais
 * arejado) e o dos demais tipos, igual ao código-fonte do app (compacto).
 */
function layoutFor(kind: CalibrationJob["kind"]): "comfort" | "compact" {
  return kind === "volumetric" || kind === "volumetricInverted"
    ? "comfort"
    : "compact";
}

export type CertificadoViewerProps = {
  job: CalibrationJob;
  client: CertClient | null;
  meta: CertificateMeta;
  cargos: { name: string; cargo: string }[];
  backHref: string;
};

export function CertificadoViewer({
  job,
  client,
  meta,
  cargos,
  backHref,
}: CertificadoViewerProps) {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const [phase, setPhase] = useState<0 | 1 | 2>(0);
  const [widths, setWidths] = useState<Record<string, string[]>>({});
  const [pages, setPages] = useState<PageItem[][] | null>(null);
  const [scale, setScale] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const { tops, leaves } = useMemo(() => {
    const cargoFor = (name: string) => {
      const key = foldKey(name);
      const hit = key ? cargos.find((c) => foldKey(c.name) === key) : undefined;
      return hit?.cargo?.trim() || DEFAULT_TECHNICIAN_CARGO;
    };
    const built = buildUnits({ job, client, meta, cargoFor });
    const flat = flatten(built);
    const all = flat.flatMap((t) => (t.t === "keep" ? t.leaves : [t.leaf]));
    return { tops: flat, leaves: all };
  }, [job, client, meta, cargos]);

  useEffect(() => {
    const prev = document.title;
    document.title = `Certificado_${meta.number || "GS"}`;
    return () => {
      document.title = prev;
    };
  }, [meta.number]);

  useEffect(() => {
    if (!mounted) return;
    let dead = false;
    const run = async () => {
      try {
        if (phase === 0) {
          await Promise.all([
            document.fonts.load('400 10pt "GSRoboto"'),
            document.fonts.load('700 10pt "GSRoboto"'),
          ]);
          await document.fonts.ready;
          if (dead || !hostRef.current) return;
          setWidths(measureWidths(hostRef.current, leaves));
          setPhase(1);
        } else if (phase === 1) {
          await new Promise((resolve) =>
            requestAnimationFrame(() => resolve(null)),
          );
          if (dead || !hostRef.current) return;
          const metrics = measureHeights(hostRef.current, leaves);
          setPages(paginate(tops, metrics));
          setPhase(2);
        }
      } catch (e) {
        if (!dead)
          setError(
            e instanceof Error ? e.message : "Falha ao montar o certificado.",
          );
      }
    };
    void run();
    return () => {
      dead = true;
    };
  }, [mounted, phase, leaves, tops]);

  useEffect(() => {
    if (!mounted) return;
    const el = scrollRef.current;
    if (!el) return;
    const fit = () => {
      const pagePx = 595.28 * PX_PER_PT;
      setScale(Math.min(1, Math.max(0.3, (el.clientWidth - 24) / pagePx)));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mounted, phase]);

  if (!mounted) return null;

  const total = pages?.length ?? 0;

  return createPortal(
    <div
      className={`gc-portal gc-lay-${layoutFor(job.kind)}`}
      data-ready={phase === 2 ? "1" : "0"}
      data-pages={total}
    >
      <style>{CERT_CSS}</style>
      <div className="gc-bar">
        <div>
          <p className="gc-bar-sub">Certificado de calibração</p>
          <p className="gc-bar-title">
            {meta.number}
            {total ? ` · ${total} ${total === 1 ? "página" : "páginas"}` : ""}
          </p>
        </div>
        <div className="gc-bar-actions">
          <Link className="gc-btn" href={backHref}>
            Voltar
          </Link>
          <button
            type="button"
            className="gc-btn gc-btn-gold"
            onClick={() => window.print()}
            disabled={phase !== 2}
          >
            Imprimir / salvar PDF
          </button>
        </div>
      </div>
      <div className="gc-scroll" ref={scrollRef}>
        {error ? (
          <p className="gc-loading">{error}</p>
        ) : pages ? (
          <div className="gc-pages" style={{ zoom: scale }}>
            {pages.map((items, i) => (
              <PageFrame
                key={i}
                items={items}
                index={i}
                total={total}
                meta={meta}
                widths={widths}
              />
            ))}
          </div>
        ) : (
          <p className="gc-loading">Montando o certificado…</p>
        )}
      </div>
      {phase < 2 ? (
        <div className="gc-measure" ref={hostRef} aria-hidden>
          {leaves.map((leaf) =>
            renderLeaf(leaf, phase === 0 ? {} : widths, true),
          )}
        </div>
      ) : null}
    </div>,
    document.body,
  );
}
