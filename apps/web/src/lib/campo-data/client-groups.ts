import { assemblyKindLabel } from "./client-systems";
import type { CampoClientSystem } from "./types";

export type ClientSystemGroup = {
  key: string;
  title: string;
  subtitle: string;
  systemType: string;
  installLocation: string;
  tag: string;
  systems: CampoClientSystem[];
};

function text(value: unknown): string {
  return value == null ? "" : String(value).trim();
}

/** Mesma chave do app: tipo + local + tag do sistema. */
export function clientSystemGroupKey(system: CampoClientSystem): string {
  const key = [system.systemType, system.installLocation, system.tag]
    .map((value) => text(value).toLowerCase())
    .join("|");
  if (key.replace(/\|/g, "") === "") return `id:${system.id}`;
  return key;
}

export function groupCampoClientSystems(
  systems: CampoClientSystem[],
): ClientSystemGroup[] {
  const order: string[] = [];
  const map = new Map<string, CampoClientSystem[]>();
  for (const system of systems) {
    const key = clientSystemGroupKey(system);
    if (!map.has(key)) {
      order.push(key);
      map.set(key, []);
    }
    map.get(key)!.push(system);
  }
  return order.map((key) => {
    const list = map.get(key)!;
    const first = list[0];
    const systemType = text(first.systemType);
    const installLocation = text(first.installLocation);
    const tag = text(first.tag);
    const title = tag || systemType || "Sistema";
    const subtitle = [
      systemType,
      installLocation,
      list.length === 1
        ? assemblyKindLabel(first.kind)
        : `${list.length} conjuntos`,
    ]
      .filter(Boolean)
      .join(" · ");
    return { key, title, subtitle, systemType, installLocation, tag, systems: list };
  });
}

export function assemblyTitle(system: CampoClientSystem): string {
  const label = assemblyKindLabel(system.kind);
  const preset = text(system.assemblyTag);
  if (preset) return `${label} ${preset}`;
  const serial = text(system.serialNumber);
  if (serial) return `${label} N/S ${serial}`;
  return label;
}

export function assemblySubtitle(system: CampoClientSystem): string {
  const make = [text(system.manufacturer), text(system.model)]
    .filter(Boolean)
    .join(" ");
  const companions = [
    system.meterCount ? `${system.meterCount} medidor(es)` : "",
    system.pt100Count ? `${system.pt100Count} PT100` : "",
    system.meshCount ? `${system.meshCount} malha(s)` : "",
    system.densimeterCount ? `${system.densimeterCount} densímetro(s)` : "",
  ].filter(Boolean);
  return [
    make,
    text(system.serialNumber) ? `N/S ${text(system.serialNumber)}` : "",
    companions.join(" · "),
  ]
    .filter(Boolean)
    .join(" · ");
}
