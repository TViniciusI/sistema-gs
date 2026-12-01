"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { FluidOption } from "@/lib/campo-data/fluid-options";

const FluidsContext = createContext<FluidOption[]>([]);

export function FluidsProvider({
  fluids,
  children,
}: {
  fluids: FluidOption[];
  children: ReactNode;
}) {
  return <FluidsContext.Provider value={fluids}>{children}</FluidsContext.Provider>;
}

export function useFluids(): FluidOption[] {
  return useContext(FluidsContext);
}
