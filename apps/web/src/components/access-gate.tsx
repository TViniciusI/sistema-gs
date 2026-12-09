"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  canAccessPath,
  type AccessProfile,
} from "@/lib/campo-data/staff-modules";

/** Bloqueia deep-link em rotas sem permissão (menu já fica filtrado). */
export function AccessGate({
  access,
  children,
}: {
  access: AccessProfile;
  children: React.ReactNode;
}) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const allowed = canAccessPath(access, pathname);

  useEffect(() => {
    if (!allowed) {
      router.replace("/?denied=1");
    }
  }, [allowed, router]);

  if (!allowed) {
    return (
      <div className="rounded-3xl border border-dashed border-navy/15 bg-white px-4 py-16 text-center text-sm text-muted">
        Sem permissão para esta área. Peça ao administrador para liberar o
        módulo no app e no sistema.
      </div>
    );
  }

  return <>{children}</>;
}
