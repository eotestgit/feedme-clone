// @vitest-environment node
import { describe, expect, test, vi } from "vitest";

import { fetchHtml, FetchPageError } from "@/lib/safe-fetch";

const PUBLIC = "93.184.216.34";
const publicLookup = async () => [{ address: PUBLIC, family: 4 }];

function html(body: string, init: ResponseInit = {}) {
  return new Response(body, {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8" },
    ...init,
  });
}

async function codeOf(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    if (error instanceof FetchPageError) return error.code;
    throw error;
  }
  return "no-error";
}

describe("fetchHtml", () => {
  test("HTML 응답 본문과 최종 URL을 돌려준다", async () => {
    const fetchImpl = vi.fn(async () => html("<p>안녕</p>"));
    const result = await fetchHtml("https://example.com/a", { fetchImpl, lookup: publicLookup });
    expect(result).toEqual({ html: "<p>안녕</p>", finalUrl: "https://example.com/a" });
  });

  test.each([
    "http://127.0.0.1/",
    "http://10.0.0.1/x",
    "http://169.254.169.254/latest/meta-data",
    "http://[::1]/",
    "http://[::ffff:127.0.0.1]/",
  ])("%s 는 요청을 보내지 않고 막는다", async (url) => {
    const fetchImpl = vi.fn();
    expect(await codeOf(fetchHtml(url, { fetchImpl, lookup: publicLookup }))).toBe("blocked");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  test("호스트 이름이 사설 주소로 해석되면 막는다", async () => {
    const fetchImpl = vi.fn();
    const lookup = async () => [{ address: "192.168.0.7", family: 4 }];
    expect(await codeOf(fetchHtml("http://intranet.example.com/", { fetchImpl, lookup }))).toBe("blocked");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  test("해석된 주소 중 하나라도 사설이면 막는다", async () => {
    const lookup = async () => [
      { address: PUBLIC, family: 4 },
      { address: "10.0.0.1", family: 4 },
    ];
    expect(await codeOf(fetchHtml("http://mixed.example.com/", { fetchImpl: vi.fn(), lookup }))).toBe("blocked");
  });

  test("http·https가 아닌 주소는 막는다", async () => {
    expect(await codeOf(fetchHtml("file:///etc/passwd", { fetchImpl: vi.fn(), lookup: publicLookup }))).toBe("blocked");
  });

  test("리다이렉트는 따라가며 매번 다시 검사한다", async () => {
    const calls: string[] = [];
    const fetchImpl = vi.fn(async (input: string | URL | Request) => {
      calls.push(String(input));
      if (calls.length === 1) {
        return new Response(null, { status: 302, headers: { location: "/next" } });
      }
      return html("<p>도착</p>");
    });
    const result = await fetchHtml("https://example.com/a", { fetchImpl, lookup: publicLookup });
    expect(calls).toEqual(["https://example.com/a", "https://example.com/next"]);
    expect(result.finalUrl).toBe("https://example.com/next");
  });

  test("사설 주소로 리다이렉트되면 막는다", async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(null, { status: 301, headers: { location: "http://127.0.0.1:8080/admin" } }),
    );
    expect(await codeOf(fetchHtml("https://example.com/a", { fetchImpl, lookup: publicLookup }))).toBe("blocked");
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  test("호스트 이름이 사설 주소로 해석되는 곳으로 리다이렉트되면 막는다", async () => {
    const lookup = async (host: string) => [
      { address: host === "evil.example.com" ? "10.1.1.1" : PUBLIC, family: 4 },
    ];
    const fetchImpl = vi.fn(async () =>
      new Response(null, { status: 302, headers: { location: "http://evil.example.com/" } }),
    );
    expect(await codeOf(fetchHtml("https://example.com/a", { fetchImpl, lookup }))).toBe("blocked");
  });

  test("리다이렉트가 너무 많으면 가져오지 못함으로 처리한다", async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(null, { status: 302, headers: { location: "/loop" } }),
    );
    expect(await codeOf(fetchHtml("https://example.com/a", { fetchImpl, lookup: publicLookup }))).toBe("failed");
  });

  test("4xx·5xx 응답은 가져오지 못함이다", async () => {
    for (const status of [404, 500]) {
      const fetchImpl = vi.fn(async () => html("x", { status }));
      expect(await codeOf(fetchHtml("https://example.com/", { fetchImpl, lookup: publicLookup }))).toBe("failed");
    }
  });

  test("네트워크 오류는 가져오지 못함이다", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    expect(await codeOf(fetchHtml("https://example.com/", { fetchImpl, lookup: publicLookup }))).toBe("failed");
  });

  test("HTML이 아닌 응답은 not-html이다", async () => {
    const fetchImpl = vi.fn(async () =>
      new Response("{}", { headers: { "content-type": "application/json" } }),
    );
    expect(await codeOf(fetchHtml("https://example.com/", { fetchImpl, lookup: publicLookup }))).toBe("not-html");
  });

  test("xhtml 응답도 HTML로 본다", async () => {
    const fetchImpl = vi.fn(async () =>
      new Response("<p>x</p>", { headers: { "content-type": "application/xhtml+xml" } }),
    );
    const result = await fetchHtml("https://example.com/", { fetchImpl, lookup: publicLookup });
    expect(result.html).toBe("<p>x</p>");
  });

  test("Content-Type의 charset대로 디코딩한다(EUC-KR)", async () => {
    const bytes = new Uint8Array([0xc7, 0xd1, 0xb1, 0xdb]); // "한글"
    const fetchImpl = vi.fn(async () =>
      new Response(bytes, { headers: { "content-type": "text/html; charset=euc-kr" } }),
    );
    const result = await fetchHtml("https://example.com/", { fetchImpl, lookup: publicLookup });
    expect(result.html).toBe("한글");
  });

  test("헤더에 charset이 없으면 meta charset을 따른다", async () => {
    const head = new TextEncoder().encode('<meta charset="euc-kr"><p>');
    const body = new Uint8Array([...head, 0xc7, 0xd1, 0xb1, 0xdb]);
    const fetchImpl = vi.fn(async () => new Response(body, { headers: { "content-type": "text/html" } }));
    const result = await fetchHtml("https://example.com/", { fetchImpl, lookup: publicLookup });
    expect(result.html).toContain("한글");
  });

  test("Content-Length가 상한을 넘으면 가져오지 못함이다", async () => {
    const fetchImpl = vi.fn(async () => html("x", { headers: { "content-type": "text/html", "content-length": "999999" } }));
    expect(await codeOf(fetchHtml("https://example.com/", { fetchImpl, lookup: publicLookup, maxBytes: 1000 }))).toBe("failed");
  });

  test("스트리밍 본문이 상한을 넘으면 가져오지 못함이다", async () => {
    const fetchImpl = vi.fn(async () => html("a".repeat(5000)));
    expect(await codeOf(fetchHtml("https://example.com/", { fetchImpl, lookup: publicLookup, maxBytes: 1000 }))).toBe("failed");
  });

  test("시간 제한을 넘으면 가져오지 못함이다", async () => {
    const fetchImpl = vi.fn(
      (_input: string | URL | Request, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
        }),
    );
    expect(await codeOf(fetchHtml("https://example.com/", { fetchImpl, lookup: publicLookup, timeoutMs: 30 }))).toBe("failed");
  });
});
