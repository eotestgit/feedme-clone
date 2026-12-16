import dns from "node:dns";
import { isIP } from "node:net";

import { Agent, fetch as undiciFetch } from "undici";

import { parseHttpUrl } from "@/lib/http-url";
import { isBlockedAddress } from "@/lib/url-guard";

export type FetchFailureCode = "blocked" | "failed" | "not-html";

export class FetchPageError extends Error {
  constructor(
    public code: FetchFailureCode,
    message?: string,
  ) {
    super(message ?? code);
    this.name = "FetchPageError";
  }
}

type Lookup = (hostname: string) => Promise<{ address: string; family: number }[]>;
type FetchImpl = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export type FetchHtmlOptions = {
  fetchImpl?: FetchImpl;
  lookup?: Lookup;
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
};

const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_MAX_BYTES = 5 * 1024 * 1024;
const DEFAULT_MAX_REDIRECTS = 5;

const defaultLookup: Lookup = (hostname) => dns.promises.lookup(hostname, { all: true });

// 연결 시점에 한 번 더 주소를 검사해 DNS rebinding으로 사설 주소에 붙는 것을 막는다.
const guardedAgent = new Agent({
  connect: {
    lookup: (hostname, options, callback) => {
      dns.lookup(hostname, { ...options, all: true }, (error, addresses) => {
        const list = addresses as dns.LookupAddress[] | undefined;
        if (error || !list) return callback(error, "", 4);
        if (list.some((a) => isBlockedAddress(a.address))) {
          return callback(new Error("blocked address"), "", 4);
        }
        if (options.all) return (callback as unknown as (e: null, a: dns.LookupAddress[]) => void)(null, list);
        return callback(null, list[0].address, list[0].family);
      });
    },
  },
});

const defaultFetch: FetchImpl = (input, init) =>
  undiciFetch(input as string | URL, {
    ...(init as object),
    dispatcher: guardedAgent,
  }) as unknown as Promise<Response>;

async function assertPublicHost(url: URL, lookup: Lookup) {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host)) {
    if (isBlockedAddress(host)) throw new FetchPageError("blocked");
    return;
  }
  let addresses: { address: string }[];
  try {
    addresses = await lookup(host);
  } catch {
    throw new FetchPageError("failed");
  }
  if (addresses.length === 0 || addresses.some((a) => isBlockedAddress(a.address))) {
    throw new FetchPageError("blocked");
  }
}

/** Content-Type의 charset, 없으면 앞부분의 <meta charset>, 둘 다 없으면 UTF-8. */
function decodeBody(bytes: Uint8Array, contentType: string): string {
  const fromHeader = contentType.match(/charset=["']?([\w-]+)/i)?.[1];
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, 2048));
  const fromMeta = head.match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1];
  for (const label of [fromHeader, fromMeta]) {
    if (!label) continue;
    try {
      return new TextDecoder(label).decode(bytes);
    } catch {
      // 알 수 없는 인코딩 이름이면 다음 후보를 시도한다.
    }
  }
  return new TextDecoder("utf-8").decode(bytes);
}

async function readLimited(response: Response, maxBytes: number): Promise<string> {
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) throw new FetchPageError("failed");
  if (!response.body) return "";

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new FetchPageError("failed");
    }
    chunks.push(value);
  }
  return decodeBody(Buffer.concat(chunks), response.headers.get("content-type") ?? "");
}

/**
 * 공개 웹 페이지의 HTML을 가져온다. 사설·루프백·링크 로컬 주소는 첫 요청과
 * 리다이렉트마다 거부하고, 시간(10초)과 응답 크기(5MB)를 제한한다.
 */
export async function fetchHtml(
  rawUrl: string,
  {
    fetchImpl = defaultFetch,
    lookup = defaultLookup,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    maxBytes = DEFAULT_MAX_BYTES,
    maxRedirects = DEFAULT_MAX_REDIRECTS,
  }: FetchHtmlOptions = {},
): Promise<{ html: string; finalUrl: string }> {
  let url = parseHttpUrl(rawUrl);
  if (!url) throw new FetchPageError("blocked");

  const signal = AbortSignal.timeout(timeoutMs);

  try {
    for (let hop = 0; hop <= maxRedirects; hop++) {
      await assertPublicHost(url, lookup);

      const response = await fetchImpl(url.href, {
        redirect: "manual",
        signal,
        headers: {
          accept: "text/html,application/xhtml+xml",
          "user-agent": "Mozilla/5.0 (compatible; FeedmeBot/1.0)",
        },
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        await response.body?.cancel().catch(() => {});
        if (!location) throw new FetchPageError("failed");
        const next = parseHttpUrl(new URL(location, url).href);
        if (!next) throw new FetchPageError("blocked");
        url = next;
        continue;
      }

      if (!response.ok) throw new FetchPageError("failed");

      const type = response.headers.get("content-type") ?? "";
      if (!/\b(text\/html|application\/xhtml\+xml)\b/i.test(type)) {
        await response.body?.cancel().catch(() => {});
        throw new FetchPageError("not-html");
      }

      return { html: await readLimited(response, maxBytes), finalUrl: url.href };
    }
  } catch (error) {
    if (error instanceof FetchPageError) throw error;
    throw new FetchPageError("failed");
  }
  throw new FetchPageError("failed");
}
