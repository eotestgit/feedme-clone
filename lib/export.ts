/** 내보내기용 Markdown: `# 제목`, `저자 · 원문 URL` 한 줄, 본문 순서. */
export function buildExportMarkdown({
  title,
  author,
  url,
  markdown,
}: {
  title: string;
  author?: string;
  url: string;
  markdown: string;
}): string {
  const byline = author ? `${author} · ${url}` : url;
  return `# ${title}\n\n${byline}\n\n${markdown}`;
}

/** 프롬프트가 비어 있지 않으면 `프롬프트` + 빈 줄 + `Markdown` 순서로 합친다. */
export function composeWithPrompt(prompt: string, markdown: string): string {
  const trimmed = prompt.trim();
  return trimmed ? `${trimmed}\n\n${markdown}` : markdown;
}

/** 페이지 제목으로 `.md` 파일명을 만든다. 쓸 수 없는 문자를 빼고, 비면 도메인을 쓴다. */
export function downloadFilename(title: string, domain: string): string {
  const cleaned = title.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "").trim();
  return `${cleaned || domain}.md`;
}
