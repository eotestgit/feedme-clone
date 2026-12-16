"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";

export function ProfileForm({
  email,
  displayName,
}: {
  email: string;
  displayName: string | null;
}) {
  const [name, setName] = useState(displayName ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError(null);

    const supabase = createClient();
    const { data: claims } = await supabase.auth.getClaims();
    const userId = claims?.claims?.sub;
    if (!userId) {
      setError("로그인이 필요합니다.");
      setIsSaving(false);
      return;
    }

    // RLS가 본인 행만 수정하도록 막는다. 행이 없거나 권한이 없으면 0건이 돌아온다.
    const { data, error } = await supabase
      .from("profiles")
      .update({ display_name: name.trim() || null })
      .eq("id", userId)
      .select("display_name");

    if (error || !data?.length) {
      setError(error?.message ?? "프로필을 저장하지 못했습니다.");
      setIsSaving(false);
      return;
    }

    toast.success("저장했습니다.");
    router.refresh();
    setIsSaving(false);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>설정</CardTitle>
        <CardDescription>내 프로필을 확인하고 표시 이름을 바꿉니다.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="email">이메일</FieldLabel>
              <Input id="email" type="email" value={email} readOnly disabled />
              <FieldDescription>이메일은 바꿀 수 없습니다.</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="display-name">표시 이름</FieldLabel>
              <Input
                id="display-name"
                type="text"
                maxLength={50}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
            <FieldError>{error}</FieldError>
            <Button type="submit" className="w-full" disabled={isSaving}>
              {isSaving ? "저장 중..." : "저장"}
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
