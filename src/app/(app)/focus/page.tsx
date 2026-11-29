import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { FocusPageClient } from "@/components/focus/FocusPageClient";
import { FocusSession } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function FocusPage() {
  const supabase = await createClient();
  if (!supabase) redirect("/login");

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: sessions } = await supabase
    .from("focus_sessions")
    .select("*")
    .eq("user_id", user.id)
    .order("completed_at", { ascending: false })
    .limit(20);

  return (
    <FocusPageClient
      userId={user.id}
      initialSessions={(sessions ?? []) as FocusSession[]}
    />
  );
}
