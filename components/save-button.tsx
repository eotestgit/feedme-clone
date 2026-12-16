"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BookmarkCheckIcon, BookmarkIcon } from "lucide-react";
import { toast } from "sonner";

import { saveArticle } from "@/app/saved/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import type { SavedArticleInput } from "@/lib/saved-article";

const LOGIN_PATH = "/auth/login?next=/";

type Props = {
  article: SavedArticleInput;
  isSignedIn: boolean;
};

export function SaveButton({ article, isSignedIn }: Props) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");

  if (!isSignedIn) {
    return (
      <Link href={LOGIN_PATH} className={buttonVariants({ variant: "outline", size: "sm" })}>
        <BookmarkIcon data-icon="inline-start" />
        로그인하고 저장
      </Link>
    );
  }

  async function save() {
    if (state !== "idle") return;
    setState("saving");
    try {
      const result = await saveArticle(article);
      if (result.status === "saved") {
        setState("saved");
        return;
      }
      setState("idle");
      if (result.status === "unauthorized") {
        router.push(LOGIN_PATH);
      } else {
        toast.error("저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
      }
    } catch {
      setState("idle");
      toast.error("저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
    }
  }

  return (
    <Button
      type="button"
      variant={state === "saved" ? "secondary" : "outline"}
      size="sm"
      disabled={state !== "idle"}
      onClick={save}
    >
      {state === "saved" ? <BookmarkCheckIcon data-icon="inline-start" /> : <BookmarkIcon data-icon="inline-start" />}
      {state === "saving" ? "저장 중…" : state === "saved" ? "저장됨" : "저장"}
    </Button>
  );
}
