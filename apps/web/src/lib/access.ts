import { redirect } from "next/navigation";
import { getProfile, type Profile } from "@/lib/auth";
import {
  canAccessModule,
  canAccessPath,
  type AccessProfile,
} from "@/lib/campo-data/staff-modules";

export function toAccessProfile(profile: Profile): AccessProfile {
  return {
    permissions: profile.permissions || "geral",
    role: profile.role,
    campoRole: profile.campo_role || profile.role,
    email: profile.email,
    login: profile.login,
  };
}

export async function requirePathAccess(pathname: string) {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  if (!canAccessPath(toAccessProfile(profile), pathname)) {
    redirect("/?denied=1");
  }
  return profile;
}

export async function requireModule(moduleKey: string) {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  if (!canAccessModule(toAccessProfile(profile), moduleKey)) {
    redirect("/?denied=1");
  }
  return profile;
}
