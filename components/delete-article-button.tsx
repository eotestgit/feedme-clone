"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import { deleteArticle } from "@/app/saved/actions";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

type Props = {
  id: string;
  title: string;
  /** 지운 뒤 이동할 주소. 없으면 현재 화면을 새로 그린다. */
  redirectTo?: string;
};

export function DeleteArticleButton({ id, title, redirectTo }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  async function confirm() {
    if (pending) return;
    setPending(true);
    try {
      const result = await deleteArticle(id);
      if (result.status === "deleted") {
        setOpen(false);
        toast.success("저장한 글을 삭제했습니다.");
        if (redirectTo) router.push(redirectTo);
        router.refresh();
        return;
      }
      if (result.status === "unauthorized") {
        router.push(`/auth/login?next=${encodeURIComponent(redirectTo ?? "/saved")}`);
        return;
      }
      toast.error("삭제하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
    } catch {
      toast.error("삭제하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
    } finally {
      setPending(false);
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger
        render={
          <Button type="button" variant="ghost" size="sm" className="text-muted-foreground">
            <Trash2Icon data-icon="inline-start" />
            삭제
          </Button>
        }
      />
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>저장한 글을 삭제할까요?</AlertDialogTitle>
          <AlertDialogDescription>
            ‘{title}’ 저장본이 삭제되며 되돌릴 수 없습니다. 원문 사이트에는 영향이 없습니다.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>취소</AlertDialogCancel>
          <Button type="button" variant="destructive" disabled={pending} onClick={confirm}>
            삭제
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
