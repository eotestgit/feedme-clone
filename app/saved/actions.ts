"use server";

import { revalidatePath } from "next/cache";

import { isUuid, parseSavedArticleInput } from "@/lib/saved-article";
import { createClient } from "@/lib/supabase/server";

export type SaveResult = { status: "saved" } | { status: "unauthorized" } | { status: "error" };
export type DeleteResult = { status: "deleted" } | { status: "unauthorized" } | { status: "error" };

/** 서버 액션은 직접 POST로도 호출되므로, 로그인 여부는 매번 서버에서 확인한다. */
async function currentUserId() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  return { supabase, userId: typeof userId === "string" ? userId : null };
}

export async function saveArticle(input: unknown): Promise<SaveResult> {
  const { supabase, userId } = await currentUserId();
  if (!userId) return { status: "unauthorized" };

  const article = parseSavedArticleInput(input);
  if (!article) return { status: "error" };

  const { error } = await supabase.from("saved_articles").upsert(
    {
      user_id: userId,
      url: article.url,
      title: article.title,
      author: article.author,
      domain: article.domain,
      favicon: article.favicon,
      published: article.published,
      word_count: article.wordCount,
      markdown: article.markdown,
      saved_at: new Date().toISOString(),
    },
    { onConflict: "user_id,url" },
  );
  if (error) {
    console.error("saveArticle failed", error.code, error.message);
    return { status: "error" };
  }

  revalidatePath("/saved");
  return { status: "saved" };
}

export async function deleteArticle(id: string): Promise<DeleteResult> {
  const { supabase, userId } = await currentUserId();
  if (!userId) return { status: "unauthorized" };
  if (typeof id !== "string" || !isUuid(id)) return { status: "error" };

  const { error } = await supabase.from("saved_articles").delete().eq("id", id).eq("user_id", userId);
  if (error) {
    console.error("deleteArticle failed", error.code, error.message);
    return { status: "error" };
  }

  revalidatePath("/saved");
  return { status: "deleted" };
}
