import { describe, expect, test } from "vitest";

import { formatSavedDate, isUuid, parseSavedArticleInput } from "@/lib/saved-article";

const VALID = {
  title: "대규모 트래픽 이야기",
  author: "김서연",
  domain: "blog.example.com",
  favicon: "https://blog.example.com/favicon.ico",
  published: "2026-11-28",
  wordCount: 3184,
  markdown: "첫 문단입니다.",
  url: "https://blog.example.com/p/1",
};

describe("parseSavedArticleInput", () => {
  test("올바른 변환 결과는 그대로 받아들인다", () => {
    expect(parseSavedArticleInput(VALID)).toEqual(VALID);
  });

  test("저자·게시일·파비콘·단어 수가 없으면 빈 값과 0으로 채운다", () => {
    const parsed = parseSavedArticleInput({ title: "t", domain: "d.com", markdown: "본문", url: "https://d.com/a" });
    expect(parsed).toEqual({
      title: "t",
      author: "",
      domain: "d.com",
      favicon: "",
      published: "",
      wordCount: 0,
      markdown: "본문",
      url: "https://d.com/a",
    });
  });

  test("URL은 정규화된 주소로 저장해 같은 글이 한 항목으로 모인다", () => {
    expect(parseSavedArticleInput({ ...VALID, url: "https://Blog.Example.com" })?.url).toBe("https://blog.example.com/");
  });

  test.each([
    ["객체가 아님", "text"],
    ["null", null],
    ["http가 아닌 URL", { ...VALID, url: "javascript:alert(1)" }],
    ["URL 누락", { ...VALID, url: undefined }],
    ["빈 제목", { ...VALID, title: "  " }],
    ["빈 본문", { ...VALID, markdown: "" }],
    ["문자열이 아닌 본문", { ...VALID, markdown: 3 }],
  ])("거부한다: %s", (_name, input) => {
    expect(parseSavedArticleInput(input)).toBeNull();
  });

  test("단어 수가 음수이거나 정수가 아니면 0으로 본다", () => {
    expect(parseSavedArticleInput({ ...VALID, wordCount: -5 })?.wordCount).toBe(0);
    expect(parseSavedArticleInput({ ...VALID, wordCount: 1.5 })?.wordCount).toBe(0);
  });
});

describe("isUuid", () => {
  test("UUID 형식만 통과시킨다", () => {
    expect(isUuid("6f1c2c52-0b4e-4f6e-9a55-3c1f6d7b8a90")).toBe(true);
    expect(isUuid("not-a-uuid")).toBe(false);
    expect(isUuid("")).toBe(false);
  });
});

describe("formatSavedDate", () => {
  test("한국 시간대 기준 날짜로 보여준다", () => {
    // UTC 15:30은 한국에서는 다음 날 00:30이다.
    expect(formatSavedDate("2026-12-15T15:30:00Z")).toBe("2026년 12월 16일");
  });

  test("해석할 수 없는 값은 빈 문자열", () => {
    expect(formatSavedDate("nope")).toBe("");
  });
});
