import Link from "next/link";
import { redirect } from "next/navigation";
import { BookmarkIcon } from "lucide-react";

import { DeleteArticleButton } from "@/components/delete-article-button";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { formatSavedDate } from "@/lib/saved-article";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "저장한 글 · Feedme" };

export default async function SavedPage() {
  const supabase = await createClient();

  // 서버에서 검증된 claims로만 로그인 여부를 판단한다.
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (!userId) redirect("/auth/login?next=/saved");

  // 목록에는 본문이 필요 없으므로 가볍게 읽는다.
  const { data, error } = await supabase
    .from("saved_articles")
    .select("id, title, domain, saved_at")
    .eq("user_id", userId)
    .order("saved_at", { ascending: false });
  if (error) {
    console.error("saved_articles list failed", error.code, error.message);
    throw new Error("저장한 글 목록을 불러오지 못했습니다.");
  }

  return (
    <main className="mx-auto flex w-full max-w-180 flex-1 flex-col gap-6 px-4 py-4 pb-12 break-keep sm:px-6">
      <h1 className="font-heading text-[22px] leading-tight font-semibold tracking-tight sm:text-[26px]">저장한 글</h1>

      {data.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <BookmarkIcon />
            </EmptyMedia>
            <EmptyTitle>저장한 글이 없습니다</EmptyTitle>
            <EmptyDescription>페이지를 변환한 뒤 저장을 누르면 여기에서 다시 볼 수 있습니다.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Link href="/" className={buttonVariants({ size: "sm" })}>
              변환하러 가기
            </Link>
          </EmptyContent>
        </Empty>
      ) : (
        <ul className="flex flex-col gap-3">
          {data.map((article) => (
            <li key={article.id}>
              <Card className="flex-row items-center gap-2 p-4">
                <Link href={`/saved/${article.id}`} className="flex min-w-0 flex-1 flex-col gap-1 rounded-sm">
                  <span className="font-medium wrap-break-word">{article.title}</span>
                  <span className="truncate text-[13px] text-muted-foreground">
                    {article.domain} · {formatSavedDate(article.saved_at)} 저장
                  </span>
                </Link>
                <DeleteArticleButton id={article.id} title={article.title} />
              </Card>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
