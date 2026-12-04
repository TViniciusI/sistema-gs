import type { CalibrationKind, CalibrationJob } from "./job";

/** Ordem dos tipos no livro — igual ao app. */
export function calibrationBundleKindOrder(kind: CalibrationKind): number {
  switch (kind) {
    case "volumetric":
    case "volumetricInverted":
      return 0;
    case "temperature":
    case "temperatureMesh":
      return 1;
    case "density":
      return 2;
    case "pressure":
      return 3;
    case "conductivity":
      return 4;
    case "telemetry":
      return 5;
  }
}

export function calibrationBundleKindTitle(kind: CalibrationKind): string {
  switch (kind) {
    case "volumetric":
      return "Calibração volumétrica";
    case "volumetricInverted":
      return "Calibração volumétrica (invertida)";
    case "temperature":
      return "Calibração de temperatura";
    case "temperatureMesh":
      return "Calibração de malha de temperatura";
    case "density":
      return "Calibração de densidade";
    case "pressure":
      return "Calibração de pressão";
    case "conductivity":
      return "Calibração de condutividade";
    case "telemetry":
      return "Calibração de telemetria";
  }
}

function identityKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ");
}

function certOrder(raw: string): number {
  const digits = /(\d+)(?!.*\d)/.exec(raw)?.[1];
  return digits ? Number(digits) : 0;
}

function locationLabel(job: CalibrationJob): string {
  const local = job.installLocation.trim();
  return local || "Sem local do sistema";
}

export type BundleLocationGroup = {
  location: string;
  byKind: Map<CalibrationKind, CalibrationJob[]>;
};

/** Agrupa certificados por local → tipo, como `groupJobsForCertificateBundle` no app. */
export function groupJobsForCertificateBundle(
  jobs: CalibrationJob[],
): BundleLocationGroup[] {
  const byLocation = new Map<string, BundleLocationGroup>();

  for (const job of jobs) {
    const location = locationLabel(job);
    const key = identityKey(location);
    let group = byLocation.get(key);
    if (!group) {
      group = { location, byKind: new Map() };
      byLocation.set(key, group);
    }
    const list = group.byKind.get(job.kind) ?? [];
    list.push(job);
    group.byKind.set(job.kind, list);
  }

  const groups = [...byLocation.values()].sort((a, b) =>
    a.location.localeCompare(b.location, "pt-BR", { numeric: true }),
  );

  for (const group of groups) {
    for (const [, list] of group.byKind) {
      list.sort((a, b) => {
        const delta = certOrder(a.number) - certOrder(b.number);
        if (delta !== 0) return delta;
        return a.number.toLowerCase().localeCompare(b.number.toLowerCase());
      });
    }
  }

  return groups;
}

export function calibrationBundleFileName(input: {
  osNumber: string;
  requester?: string;
}): string {
  const os = input.osNumber.trim() || "OS";
  const safeOs = os.replace(/[\\/:*?"<>|]/g, "-");
  const who = (input.requester ?? "")
    .trim()
    .replace(/[\\/:*?"<>|]/g, "-")
    .replace(/\s+/g, "_");
  if (!who) return `Book_Certificado_Calibracao_${safeOs}.pdf`;
  return `Book_Certificado_Calibracao_${who}_${safeOs}.pdf`;
}
