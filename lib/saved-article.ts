import { parseHttpUrl } from "@/lib/http-url";

/** 저장할 때 보관하는 변환 결과의 복사본. */
export type SavedArticleInput = {
  title: string;
  author: string;
  domain: string;
  favicon: string;
  published: string;
  wordCount: number;
  markdown: string;
  url: string;
};

/** 목록과 상세 화면이 읽는 저장한 글의 한 행. */
export type SavedArticle = SavedArticleInput & {
  id: string;
  savedAt: string;
};

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** 클라이언트가 보낸 값을 저장 가능한 형태로 검증한다. 올바르지 않으면 null. */
export function parseSavedArticleInput(value: unknown): SavedArticleInput | null {
  if (typeof value !== "object" || value === null) return null;
  const input = value as Record<string, unknown>;

  const url = typeof input.url === "string" ? parseHttpUrl(input.url) : null;
  const title = text(input.title);
  const markdown = typeof input.markdown === "string" ? input.markdown.trim() : "";
  if (!url || !title || !markdown) return null;

  const wordCount = Number.isInteger(input.wordCount) && (input.wordCount as number) > 0 ? (input.wordCount as number) : 0;

  return {
    title,
    author: text(input.author),
    domain: text(input.domain) || url.hostname,
    favicon: text(input.favicon),
    published: text(input.published),
    wordCount,
    markdown,
    url: url.href,
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID.test(value);
}

type Row = {
  id: string;
  url: string;
  title: string;
  author: string;
  domain: string;
  favicon: string;
  published: string;
  word_count: number;
  markdown: string;
  saved_at: string;
};

/** DB 행을 화면에서 쓰는 모양으로 바꾼다. */
export function toSavedArticle(row: Row): SavedArticle {
  return {
    id: row.id,
    url: row.url,
    title: row.title,
    author: row.author,
    domain: row.domain,
    favicon: row.favicon,
    published: row.published,
    wordCount: row.word_count,
    markdown: row.markdown,
    savedAt: row.saved_at,
  };
}

export const SAVED_ARTICLE_COLUMNS =
  "id, url, title, author, domain, favicon, published, word_count, markdown, saved_at";

/** 저장 시각을 한국 날짜로 보여준다. 서버 시간대에 따라 하루가 밀리지 않도록 시간대를 고정한다. */
export function formatSavedDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Seoul",
  }).format(date);
}
