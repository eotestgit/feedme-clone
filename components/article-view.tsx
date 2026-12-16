import type { ReactNode } from "react";

import { ExportPanel } from "@/components/export-panel";
import { MarkdownView } from "@/components/markdown-view";
import { Card } from "@/components/ui/card";
import { buildExportMarkdown } from "@/lib/export";
import type { SavedArticleInput } from "@/lib/saved-article";

/** 페이지에 적힌 날짜를 그대로 보여준다. 시간대를 변환하면 하루가 밀릴 수 있다. */
function formatPublished(value: string) {
  const isoDay = value.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
  const date = new Date(isoDay ?? value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: isoDay ? "UTC" : undefined,
  }).format(date);
}

type Props = {
  article: SavedArticleInput;
  /** 제목 헤더 아래에 놓는 동작 버튼(저장, 삭제 등). */
  actions?: ReactNode;
};

/** 변환 결과 화면과 저장한 글 화면이 함께 쓰는 글 보기. */
export function ArticleView({ article, actions }: Props) {
  const meta = [
    article.author && (
      <span key="author">
        저자 <b className="font-medium text-foreground">{article.author}</b>
      </span>
    ),
    article.published && <span key="published">{formatPublished(article.published)}</span>,
    article.wordCount > 0 && <span key="words">약 {article.wordCount.toLocaleString("ko-KR")}단어</span>,
  ].filter(Boolean);

  return (
    <Card className="gap-0 py-0">
      <article className="flex flex-col">
        <header className="flex flex-col gap-2 border-b px-4 pt-5 pb-4 sm:px-5">
          <div className="flex min-w-0 items-center gap-2 text-[13px] text-muted-foreground">
            {article.favicon ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={article.favicon} alt="" width={16} height={16} className="size-4 flex-none rounded-sm" referrerPolicy="no-referrer" />
            ) : (
              <span className="grid size-4 flex-none place-items-center rounded-sm bg-muted text-[10px] font-bold uppercase">
                {article.domain.charAt(0)}
              </span>
            )}
            <span className="truncate">
              {article.domain} · {article.url}
            </span>
          </div>
          <h2 className="text-[22px] leading-snug font-semibold tracking-tight wrap-break-word">{article.title}</h2>
          {meta.length > 0 && (
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-muted-foreground">{meta}</div>
          )}
          {actions && <div className="flex flex-wrap items-center gap-2 pt-1">{actions}</div>}
        </header>
        <ExportPanel
          exportMarkdown={buildExportMarkdown({
            title: article.title,
            author: article.author || undefined,
            url: article.url,
            markdown: article.markdown,
          })}
          title={article.title}
          domain={article.domain}
        />
        <MarkdownView markdown={article.markdown} />
      </article>
    </Card>
  );
}
