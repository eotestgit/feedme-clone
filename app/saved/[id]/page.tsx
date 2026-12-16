import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";

import { ArticleView } from "@/components/article-view";
import { DeleteArticleButton } from "@/components/delete-article-button";
import { buttonVariants } from "@/components/ui/button";
import { isUuid, toSavedArticle, SAVED_ARTICLE_COLUMNS } from "@/lib/saved-article";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "저장한 글 · Feedme" };

export default async function SavedArticlePage({ params }: PageProps<"/saved/[id]">) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (!userId) redirect(`/auth/login?next=${encodeURIComponent(`/saved/${id}`)}`);

  if (!isUuid(id)) notFound();

  // 소유자 조건을 앱에서도 걸어, 남의 글과 없는 글이 같은 404로 보이게 한다.
  const { data, error } = await supabase
    .from("saved_articles")
    .select(SAVED_ARTICLE_COLUMNS)
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    console.error("saved_articles get failed", error.code, error.message);
    throw new Error("저장한 글을 불러오지 못했습니다.");
  }
  if (!data) notFound();

  const article = toSavedArticle(data);

  return (
    <main className="mx-auto flex w-full max-w-180 flex-1 flex-col gap-4 px-4 py-4 pb-12 break-keep sm:px-6">
      <div>
        <Link href="/saved" className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <ArrowLeftIcon data-icon="inline-start" />
          저장한 글
        </Link>
      </div>
      <ArticleView
        article={article}
        actions={<DeleteArticleButton id={article.id} title={article.title} redirectTo="/saved" />}
      />
    </main>
  );
}
