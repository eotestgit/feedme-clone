import { convertHtml, EmptyContentError } from "@/lib/convert";
import { fetchHtml, FetchPageError } from "@/lib/safe-fetch";
import { parseHttpUrl } from "@/lib/http-url";

export type ConvertErrorCode =
  | "invalid-url"
  | "blocked"
  | "fetch-failed"
  | "not-html"
  | "empty";

function fail(error: ConvertErrorCode, status: number) {
  return Response.json({ error }, { status });
}

export async function POST(request: Request): Promise<Response> {
  let url: URL | null = null;
  try {
    const body = await request.json();
    if (typeof body?.url === "string") url = parseHttpUrl(body.url);
  } catch {
    // 본문이 JSON이 아니면 아래에서 invalid-url로 처리한다.
  }
  if (!url) return fail("invalid-url", 400);

  try {
    const { html, finalUrl } = await fetchHtml(url.href);
    const converted = await convertHtml(html, finalUrl);
    return Response.json({
      ...converted,
      title: converted.title || converted.domain,
      url: finalUrl,
    });
  } catch (error) {
    if (error instanceof FetchPageError) {
      if (error.code === "blocked") return fail("blocked", 400);
      if (error.code === "not-html") return fail("not-html", 422);
      return fail("fetch-failed", 502);
    }
    if (error instanceof EmptyContentError) return fail("empty", 422);
    return fail("fetch-failed", 502);
  }
}
