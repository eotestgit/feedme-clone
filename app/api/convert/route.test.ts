// @vitest-environment node
import { beforeEach, describe, expect, test, vi } from "vitest";

import { EmptyContentError } from "@/lib/convert";
import { FetchPageError } from "@/lib/safe-fetch";

const fetchHtml = vi.fn();
const convertHtml = vi.fn();

vi.mock("@/lib/safe-fetch", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/safe-fetch")>()),
  fetchHtml: (...args: unknown[]) => fetchHtml(...args),
}));
vi.mock("@/lib/convert", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/convert")>()),
  convertHtml: (...args: unknown[]) => convertHtml(...args),
}));

import { POST } from "@/app/api/convert/route";

function post(body: unknown) {
  return POST(
    new Request("http://localhost/api/convert", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  fetchHtml.mockReset();
  convertHtml.mockReset();
});

describe("POST /api/convert", () => {
  test("성공하면 변환 결과와 최종 URL을 돌려준다", async () => {
    fetchHtml.mockResolvedValue({ html: "<p/>", finalUrl: "https://example.com/final" });
    convertHtml.mockResolvedValue({
      title: "제목",
      author: "저자",
      domain: "example.com",
      favicon: "https://example.com/f.ico",
      published: "2026-11-28",
      wordCount: 10,
      markdown: "본문",
    });

    const res = await post({ url: "https://example.com/a" });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      title: "제목",
      author: "저자",
      domain: "example.com",
      favicon: "https://example.com/f.ico",
      published: "2026-11-28",
      wordCount: 10,
      markdown: "본문",
      url: "https://example.com/final",
    });
    expect(convertHtml).toHaveBeenCalledWith("<p/>", "https://example.com/final");
  });

  test("제목이 없으면 도메인 이름을 제목으로 쓴다", async () => {
    fetchHtml.mockResolvedValue({ html: "", finalUrl: "https://example.com/a" });
    convertHtml.mockResolvedValue({
      title: "",
      author: "",
      domain: "example.com",
      favicon: "",
      published: "",
      wordCount: 1,
      markdown: "본문",
    });
    const body = await (await post({ url: "https://example.com/a" })).json();
    expect(body.title).toBe("example.com");
  });

  test.each([{}, { url: 3 }, { url: "ftp://x.com" }, { url: "그냥 글" }, "not json"])(
    "잘못된 입력 %j 은 400 invalid-url이다",
    async (input) => {
      const res = await post(input);
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "invalid-url" });
      expect(fetchHtml).not.toHaveBeenCalled();
    },
  );

  test.each([
    ["blocked", 400],
    ["failed", 502],
    ["not-html", 422],
  ] as const)("가져오기 실패 코드 %s 는 %i 로 구분해 알린다", async (code, status) => {
    fetchHtml.mockRejectedValue(new FetchPageError(code));
    const res = await post({ url: "https://example.com/a" });
    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ error: code === "failed" ? "fetch-failed" : code });
  });

  test("본문이 비어 있으면 422 empty다", async () => {
    fetchHtml.mockResolvedValue({ html: "", finalUrl: "https://example.com/a" });
    convertHtml.mockRejectedValue(new EmptyContentError());
    const res = await post({ url: "https://example.com/a" });
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ error: "empty" });
  });

  test("추출기가 예상 밖으로 실패해도 가져오지 못함으로 안내한다", async () => {
    fetchHtml.mockResolvedValue({ html: "", finalUrl: "https://example.com/a" });
    convertHtml.mockRejectedValue(new Error("boom"));
    const res = await post({ url: "https://example.com/a" });
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "fetch-failed" });
  });
});
