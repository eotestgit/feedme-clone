// @vitest-environment node
import { describe, expect, test } from "vitest";

import { convertHtml, EmptyContentError } from "@/lib/convert";

const ARTICLE = `<!doctype html><html><head>
<title>샘플 글 | 블로그</title>
<meta name="author" content="김서연">
<meta property="og:title" content="샘플 글">
</head><body>
<nav><a href="/">홈</a><a href="/about">소개</a></nav>
<article>
<h1>샘플 글</h1>
<p>첫 문단입니다. 본문이 충분히 길어야 추출기가 본문으로 인식합니다. 이 문장은 그 길이를 채우기 위한 문장이며 계속 이어집니다.</p>
<h2>소제목</h2>
<ul><li>하나</li><li>둘</li></ul>
<p>링크는 <a href="https://example.com/x">여기</a>에 있습니다. 코드는 <code>const a = 1</code> 입니다.</p>
<pre><code>console.log("hi")</code></pre>
<p>마지막 문단입니다. 본문이 충분히 길어야 추출기가 본문으로 인식합니다. 이 문장도 길이를 채웁니다.</p>
</article>
<footer>저작권 푸터</footer>
</body></html>`;

describe("convertHtml", () => {
  test("본문을 Markdown으로, 제목·저자·도메인과 함께 돌려준다", async () => {
    const result = await convertHtml(ARTICLE, "https://blog.example.com/p/1");

    expect(result.title).toBe("샘플 글");
    expect(result.author).toBe("김서연");
    expect(result.domain).toBe("blog.example.com");
    expect(result.markdown).toContain("## 소제목");
    expect(result.markdown).toContain("- 하나");
    expect(result.markdown).toContain("[여기](https://example.com/x)");
    expect(result.markdown).toContain("console.log");
    expect(result.markdown).not.toContain("저작권 푸터");
    expect(result.wordCount).toBeGreaterThan(0);
  });

  test("상대 경로 파비콘은 페이지 URL 기준 절대 URL로 바꾼다", async () => {
    const html = ARTICLE.replace("</head>", '<link rel="icon" href="/static/favicon/site.ico"></head>');
    const result = await convertHtml(html, "https://blog.example.com/p/1");
    expect(result.favicon).toBe("https://blog.example.com/static/favicon/site.ico");
  });

  test("추출한 본문이 비어 있으면 EmptyContentError를 던진다", async () => {
    await expect(
      convertHtml("<html><head><title>x</title></head><body></body></html>", "https://example.com/"),
    ).rejects.toBeInstanceOf(EmptyContentError);
  });
});
