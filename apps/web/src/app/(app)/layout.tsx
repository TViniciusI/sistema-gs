import { redirect } from "next/navigation";
import { ROLE_LABELS } from "@gs/shared";
import { AppShell } from "@/components/app-shell";
import { toAccessProfile } from "@/lib/access";
import { getProfile } from "@/lib/auth";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await getProfile();
  if (!profile) {
    redirect("/login");
  }

  const roleLabel =
    profile.role_label || ROLE_LABELS[profile.role] || profile.role;

  return (
    <AppShell
      name={profile.full_name}
      role={roleLabel}
      access={toAccessProfile(profile)}
      source={profile.source}
    >
      {children}
    </AppShell>
  );
}
