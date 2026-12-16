import { describe, expect, test } from "vitest";

import {
  buildExportMarkdown,
  composeWithPrompt,
  downloadFilename,
} from "@/lib/export";

describe("buildExportMarkdown", () => {
  test("제목, 저자 · 원문 URL 줄, 본문 순서로 만든다", () => {
    expect(
      buildExportMarkdown({
        title: "글 제목",
        author: "김서연",
        url: "https://example.com/a",
        markdown: "본문입니다.",
      }),
    ).toBe("# 글 제목\n\n김서연 · https://example.com/a\n\n본문입니다.");
  });

  test("저자가 없으면 원문 URL만 쓴다", () => {
    expect(
      buildExportMarkdown({
        title: "글 제목",
        url: "https://example.com/a",
        markdown: "본문",
      }),
    ).toBe("# 글 제목\n\nhttps://example.com/a\n\n본문");
  });
});

describe("composeWithPrompt", () => {
  test("프롬프트가 없으면 Markdown만 돌려준다", () => {
    expect(composeWithPrompt("", "본문")).toBe("본문");
    expect(composeWithPrompt("   ", "본문")).toBe("본문");
  });

  test("프롬프트 + 빈 줄 + Markdown 순서로 합친다", () => {
    expect(composeWithPrompt("요약해줘", "본문")).toBe("요약해줘\n\n본문");
  });
});

describe("downloadFilename", () => {
  test("제목으로 .md 파일명을 만든다", () => {
    expect(downloadFilename("글 제목", "example.com")).toBe("글 제목.md");
  });

  test("파일명에 쓸 수 없는 문자는 제거한다", () => {
    expect(downloadFilename('a/b\\c:d*e?f"g<h>i|j', "example.com")).toBe(
      "abcdefghij.md",
    );
  });

  test("제목이 없거나 제거 후 비면 도메인 이름을 쓴다", () => {
    expect(downloadFilename("", "example.com")).toBe("example.com.md");
    expect(downloadFilename("///", "example.com")).toBe("example.com.md");
  });
});
