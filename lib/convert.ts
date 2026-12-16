import { Defuddle } from "defuddle/node";
import { parseHTML } from "linkedom";

export type Converted = {
  title: string;
  author: string;
  domain: string;
  favicon: string;
  published: string;
  wordCount: number;
  markdown: string;
};

/** 본문 추출 결과가 비어 있을 때 던진다. */
export class EmptyContentError extends Error {
  constructor() {
    super("추출한 본문이 비어 있습니다.");
    this.name = "EmptyContentError";
  }
}

/** 상대 경로 URL을 페이지 URL 기준 절대 URL로 바꾼다. 해석할 수 없으면 빈 문자열. */
function absoluteUrl(value: string | undefined, base: string): string {
  if (!value) return "";
  try {
    return new URL(value, base).href;
  } catch {
    return "";
  }
}

/** HTML에서 본문을 Markdown으로 추출한다. DOM 구현은 linkedom을 쓴다. */
export async function convertHtml(html: string, url: string): Promise<Converted> {
  const { document } = parseHTML(html);
  const result = await Defuddle(document as unknown as Document, url, {
    markdown: true,
  });

  const markdown = (result.content ?? "").trim();
  if (!markdown) throw new EmptyContentError();

  return {
    title: (result.title ?? "").trim(),
    author: (result.author ?? "").trim(),
    domain: result.domain || new URL(url).hostname,
    favicon: absoluteUrl(result.favicon, url),
    published: (result.published ?? "").trim(),
    wordCount: result.wordCount ?? 0,
    markdown,
  };
}
