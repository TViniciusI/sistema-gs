/** Módulos de permissão — mesmos códigos/rótulos do GS Campo (`staffModuleLabels`). */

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
