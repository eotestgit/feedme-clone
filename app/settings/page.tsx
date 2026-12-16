import { redirect } from "next/navigation";

import { ProfileForm } from "@/components/profile-form";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "설정 · Feedme" };

export default async function SettingsPage() {
  const supabase = await createClient();

  // 서버에서 검증된 claims로만 로그인 여부를 판단한다.
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (!userId) {
    redirect("/auth/login?next=/settings");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("email, display_name")
    .eq("id", userId)
    .single();

  if (!profile) {
    redirect("/auth/login?next=/settings");
  }

  return (
    <main className="mx-auto w-full max-w-sm flex-1 px-4 py-10 break-keep sm:px-6">
      <ProfileForm email={profile.email} displayName={profile.display_name} />
    </main>
  );
}
