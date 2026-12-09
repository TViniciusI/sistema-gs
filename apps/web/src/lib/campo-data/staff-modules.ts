/** Módulos de permissão — mesmos códigos do app e do sistema web. */

export const STAFF_MODULES: { key: string; label: string }[] = [
  { key: "clientes", label: "Clientes e Sistemas" },
  { key: "gerar_os", label: "Gerar OS e Propostas" },
  { key: "pesquisar_os", label: "Pesquisar e Reativar OS" },
  { key: "tecnico", label: "Área do Técnico (RDO de Campo)" },
  { key: "calibracao", label: "Calibração (Preencher)" },
  { key: "emitir_cert", label: "Emitir Certificados de Calibração" },
  { key: "tabelas", label: "Tabelas de Vazão" },
  { key: "documentos", label: "Meus Documentos (RH)" },
  { key: "horas", label: "Análise de Horas da Equipe" },
  { key: "funcionarios", label: "Gestão de Funcionários e Acessos" },
];

export const STAFF_MODULE_KEYS = STAFF_MODULES.map((m) => m.key);

/** Pacote padrão do técnico quando a planilha está em `geral`/vazio. */
export const TECHNICIAN_DEFAULT_MODULES = ["tecnico", "documentos"] as const;

export function isGeneralAccess(permissions: string): boolean {
  const clean = permissions.trim().toLowerCase();
  return clean === "" || clean === "geral" || clean === "todos";
}

export function parsePermissionKeys(permissions: string): string[] {
  if (isGeneralAccess(permissions)) return [...STAFF_MODULE_KEYS];
  return permissions
    .split(",")
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);
}

export function serializePermissions(
  general: boolean,
  selected: Iterable<string>,
): string {
  if (general) return "geral";
  return [...selected]
    .map((k) => k.trim().toLowerCase())
    .filter(Boolean)
    .join(",");
}

export function permissionsSummary(permissions: string): string {
  if (isGeneralAccess(permissions)) return "Acesso Geral";
  const list = parsePermissionKeys(permissions);
  if (list.length === 0) return "Nenhum módulo liberado";
  const labels = list.map((key) => {
    const hit = STAFF_MODULES.find((m) => m.key === key);
    return hit?.label ?? key;
  });
  return labels.join(", ");
}

export type AccessProfile = {
  permissions?: string | null;
  /** Papel mapeado do escritório (`admin` / `office` / `technician`). */
  role?: string | null;
  /** Papel bruto da planilha (`tecnico` / `admin` / `ambos` / `dev`). */
  campoRole?: string | null;
  email?: string | null;
  login?: string | null;
};

function normalizeRole(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function isAdministrativeRole(profile: AccessProfile) {
  const campo = normalizeRole(profile.campoRole || "");
  const role = normalizeRole(profile.role || "");
  if (
    campo === "admin" ||
    campo === "adm" ||
    campo === "administrativo" ||
    campo === "ambos" ||
    campo === "tecnico e administrativo" ||
    campo === "dev" ||
    campo === "desenvolvedor"
  ) {
    return true;
  }
  return (
    role === "admin" ||
    role === "office" ||
    role.includes("admin") ||
    role.includes("escrit")
  );
}

export function isDeveloperIdentity(profile: AccessProfile) {
  const campo = normalizeRole(profile.campoRole || "");
  if (campo === "dev" || campo === "desenvolvedor") return true;
  const email = String(profile.email || "").toLowerCase();
  const login = String(profile.login || "").toLowerCase();
  return (
    email.includes("vinicius") ||
    login === "dev" ||
    login === "vinicius"
  );
}

/**
 * Mesma regra do app (`AppUser.canAccess`):
 * - personalizado → só os módulos marcados (+ tecnico implica documentos)
 * - geral/vazio → admin/ambos tudo; técnico só campo + documentos
 */
export function canAccessModule(
  profile: AccessProfile,
  moduleKey: string,
): boolean {
  if (isDeveloperIdentity(profile)) return true;
  const key = moduleKey.trim().toLowerCase();
  if (!key) return false;

  const permissions = String(profile.permissions || "geral");
  const custom = !isGeneralAccess(permissions);
  const list = custom
    ? permissions
        .split(",")
        .map((p) => p.trim().toLowerCase())
        .filter(Boolean)
    : [];

  if (custom) {
    if (list.includes(key)) return true;
    if (key === "documentos" && list.includes("tecnico")) return true;
    return false;
  }

  if (isAdministrativeRole(profile)) return true;
  return (TECHNICIAN_DEFAULT_MODULES as readonly string[]).includes(key);
}

export function canAccessAnyModule(
  profile: AccessProfile,
  moduleKeys: string[],
) {
  if (moduleKeys.length === 0) return true;
  return moduleKeys.some((key) => canAccessModule(profile, key));
}

/**
 * Módulos exigidos por rota do escritório.
 * Array vazio = sempre liberado para quem está logado.
 * Vários códigos = basta um.
 */
export const SYSTEM_ROUTE_MODULES: { match: string; modules: string[] }[] = [
  { match: "/", modules: [] },
  { match: "/configuracoes", modules: [] },
  { match: "/clientes", modules: ["clientes"] },
  { match: "/propostas", modules: ["gerar_os"] },
  { match: "/os", modules: ["gerar_os", "pesquisar_os", "tecnico"] },
  { match: "/arquivos", modules: ["gerar_os", "pesquisar_os", "tecnico"] },
  { match: "/campo", modules: ["tecnico"] },
  { match: "/documentos", modules: ["documentos", "tecnico"] },
  { match: "/equipe/horas", modules: ["horas", "funcionarios"] },
  { match: "/equipe", modules: ["funcionarios"] },
  { match: "/calibracao/revisao", modules: ["clientes", "calibracao"] },
  { match: "/calibracao", modules: ["calibracao", "emitir_cert"] },
  { match: "/certificados", modules: ["emitir_cert"] },
  { match: "/padroes", modules: ["calibracao", "emitir_cert"] },
  { match: "/fluidos", modules: ["calibracao", "emitir_cert"] },
  { match: "/tabelas", modules: ["tabelas"] },
  { match: "/vencimentos", modules: ["calibracao", "emitir_cert", "tabelas"] },
  { match: "/auditoria", modules: ["funcionarios"] },
  { match: "/locais", modules: ["clientes"] },
  { match: "/equipamentos", modules: ["clientes"] },
];

export function modulesForPath(pathname: string): string[] {
  const path = pathname.trim() || "/";
  const sorted = [...SYSTEM_ROUTE_MODULES].sort(
    (a, b) => b.match.length - a.match.length,
  );
  for (const row of sorted) {
    if (row.match === "/") {
      if (path === "/") return row.modules;
      continue;
    }
    if (path === row.match || path.startsWith(`${row.match}/`)) {
      return row.modules;
    }
  }
  return [];
}

export function canAccessPath(profile: AccessProfile, pathname: string) {
  return canAccessAnyModule(profile, modulesForPath(pathname));
}
