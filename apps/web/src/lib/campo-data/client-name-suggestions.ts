import type { CampoClient } from "./types";
import { uniqueSuggestions } from "@/components/ui/suggest-input";

function rawText(client: CampoClient, key: string) {
  const value = client.raw?.[key];
  return typeof value === "string" ? value : "";
}

/** Nomes/cargos/serviços já usados nos cadastros de cliente (para sugestão ao digitar). */
export function buildClientNameSuggestions(clients: CampoClient[]) {
  return {
    requesters: uniqueSuggestions(clients.map((c) => c.requester)),
    baseNames: uniqueSuggestions(clients.map((c) => c.baseName)),
    cargos: uniqueSuggestions(clients.map((c) => c.baseCargo)),
    services: uniqueSuggestions(clients.map((c) => rawText(c, "service"))),
    clientNames: uniqueSuggestions(clients.map((c) => c.name)),
  };
}
