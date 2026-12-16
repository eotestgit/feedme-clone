"use client";

import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

export function LogoutButton() {
  const router = useRouter();

  const logout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    // 공통 헤더를 로그아웃 상태로 다시 그린다.
    router.refresh();
  };

  return (
    <Button type="button" variant="ghost" size="sm" onClick={logout}>
      로그아웃
    </Button>
  );
}
