import type { CampoFluid } from "./catalog";

export type FluidOption = { id: string; name: string; summary: string };

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : String(value ?? "").trim();
}

function range(min: string, max: string): string {
  if (min && max && min !== max) return `${min} a ${max}`;
  return min || max;
}

/** Mesmo resumo do app: "Dens. 0,74 a 0,76 (20 °C) · Visc. 1,2 (40 °C)". */
export function fluidSummary(raw: Record<string, unknown>): string {
  const density = range(text(raw.densityMin), text(raw.densityMax));
  const viscosity = range(text(raw.viscosityMin), text(raw.viscosityMax));
  const withTemp = (value: string, temp: unknown) =>
    text(temp) ? `${value} (${text(temp)})` : value;
  return [
    density && `Dens. ${withTemp(density, raw.densityRefTemp)}`,
    viscosity && `Visc. ${withTemp(viscosity, raw.viscosityRefTemp)}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function toFluidOptions(fluids: CampoFluid[]): FluidOption[] {
  return fluids
    .filter((fluid) => fluid.name.trim())
    .map((fluid) => ({
      id: fluid.id,
      name: fluid.name.trim(),
      summary:
        fluidSummary(fluid.raw) ||
        [
          fluid.density && `Dens. ${fluid.density}`,
          fluid.viscosity && `Visc. ${fluid.viscosity}`,
        ]
          .filter(Boolean)
          .join(" · "),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}
