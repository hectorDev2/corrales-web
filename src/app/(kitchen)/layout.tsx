import Link from "next/link";

import { LogoutButton } from "@/components/auth/LogoutButton";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

export default async function KitchenLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: profile } = user
    ? await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle()
    : { data: null };

  return (
    <div className="bg-surface min-h-screen">
      <header className="bg-surface/95 border-outline-variant/10 fixed inset-x-0 top-0 z-50 flex h-16 items-center justify-between border-b px-4 backdrop-blur-sm">
        <span className="text-on-surface text-lg font-black tracking-tighter">
          Corrales <span className="text-primary">Cocina</span>
        </span>
        <div className="flex items-center gap-3">
          {profile?.role === "admin" && (
            <Link href="/admin" className="text-primary text-sm font-bold">
              ← Panel
            </Link>
          )}
          <LogoutButton />
        </div>
      </header>
      <main className="pt-16">{children}</main>
    </div>
  );
}
