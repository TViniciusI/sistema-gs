function text(value: unknown): string {
  return String(value ?? "").trim();
}

/** Primeiro nome, sem acento — mesma chave das funções da OS. */
export function personFirstKey(name: string): string {
  return (
    text(name)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .split(/\s+/)[0] || ""
  );
}

export function osTeamNames(technicianName: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of text(technicianName).split(",")) {
    const name = part.trim();
    const key = personFirstKey(name);
    if (!name || !key || seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out;
}

function teamMember(team: string[], name: string): string {
  const key = personFirstKey(name);
  if (!key || name.includes(",")) return "";
  return team.find((member) => personFirstKey(member) === key) || "";
}

export function responsibleOsTechnician(
  team: string[],
  funcoes: Record<string, string> | undefined,
): string {
  if (!funcoes) return "";
  for (const member of team) {
    const role = text(funcoes[personFirstKey(member)]).toLowerCase();
    if (role.includes("respons")) return member;
  }
  return "";
}

/**
 * Signatário do certificado: um técnico da OS.
 * A lista inteira da OS e o nome de quem só está emitindo no escritório
 * não entram como assinatura.
 */
export function certificateSignatory(input: {
  stored?: string;
  fieldTechnicianName?: string;
  osTechnicianName?: string;
  funcoes?: Record<string, string>;
}): string {
  const team = osTeamNames(input.osTechnicianName || "");
  const stored = text(input.stored);
  const field = text(input.fieldTechnicianName);
  if (team.length === 0) return stored || field;

  const selected = teamMember(team, stored) || teamMember(team, field);
  if (selected) return selected;

  return (
    responsibleOsTechnician(team, input.funcoes) ||
    team[0] ||
    ""
  );
}

export function osFuncoesFromRaw(raw: Record<string, unknown> | undefined): Record<string, string> {
  const rdo = raw?.rdo;
  if (!rdo || typeof rdo !== "object" || Array.isArray(rdo)) return {};
  let map = (rdo as Record<string, unknown>).technicianFuncoes;
  if (typeof map === "string" && map.trim()) {
    try {
      map = JSON.parse(map) as unknown;
    } catch {
      return {};
    }
  }
  if (!map || typeof map !== "object" || Array.isArray(map)) return {};
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(map as Record<string, unknown>)) {
    const role = text(value);
    const folded = personFirstKey(key) || key.trim().toLowerCase();
    if (folded && role) out[folded] = role;
  }
  return out;
}
