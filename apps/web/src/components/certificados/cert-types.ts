import type { ReactNode } from "react";

export type TableCell = string | { c: ReactNode; cls?: string };

export type ColSpec = { flex?: number; pt?: number };

export type HeadRowSpec = { kind: "head" | "unit"; cells: TableCell[] };

export type TableRowSpec = {
  key: string;
  cells: TableCell[];
  bg?: "row" | "white" | "none";
};

export type TableUnit = {
  t: "table";
  key: string;
  cols: ColSpec[];
  head: HeadRowSpec[];
  rows: TableRowSpec[];
  auto?: boolean;
  border?: number;
  padTop?: number;
  padBottom?: number;
  cls?: string;
};

export type NodeUnit = {
  t: "node";
  key: string;
  node: ReactNode;
  keepNext?: boolean;
};

export type KeepUnit = {
  t: "keep";
  key: string;
  units: Unit[];
};

export type Unit = NodeUnit | TableUnit | KeepUnit;

export type CertificateMeta = {
  number: string;
  date: string;
  issued: string;
};
