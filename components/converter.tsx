"use client";

import { useRef, useState } from "react";
import { CircleAlertIcon, FileTextIcon, XIcon } from "lucide-react";

import { ExportPanel } from "@/components/export-panel";
import { MarkdownView } from "@/components/markdown-view";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { buildExportMarkdown } from "@/lib/export";
import { parseHttpUrl } from "@/lib/http-url";

type Result = {
  title: string;
  author: string;
  domain: string;
  favicon: string;
  published: string;
  wordCount: number;
  markdown: string;
  url: string;
};

type ErrorCode = "fetch-failed" | "empty" | "not-html" | "blocked";

const ERRORS: Record<ErrorCode, { title: string; description: string }> = {
  "fetch-failed": {
    title: "페이지를 가져오지 못했습니다",
    description: "사이트가 응답하지 않거나(10초 초과) 접근을 거부했습니다. 주소를 확인한 뒤 다시 시도해 주세요.",
  },
  empty: {
    title: "본문을 찾지 못했습니다",
    description:
      "페이지는 열었지만 읽을 만한 본문이 없었습니다. 로그인이 필요하거나, 화면을 JavaScript로 그리는 페이지일 수 있습니다.",
  },
  "not-html": {
    title: "HTML 문서가 아닙니다",
    description: "PDF나 이미지 같은 파일이 아니라 웹 페이지 주소를 입력해 주세요.",
  },
  blocked: {
    title: "허용하지 않는 주소입니다",
    description: "내부망이나 로컬 주소는 변환할 수 없습니다. 공개된 웹 페이지 주소를 입력해 주세요.",
  },
};

const HINT = "공개된 웹 페이지만 변환할 수 있습니다.";
const INVALID = "http:// 또는 https://로 시작하는 올바른 주소를 입력해 주세요.";

/** 페이지에 적힌 날짜를 그대로 보여준다. 시간대를 변환하면 하루가 밀릴 수 있다. */
function formatPublished(value: string) {
  const isoDay = value.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
  const date = new Date(isoDay ?? value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: isoDay ? "UTC" : undefined,
  }).format(date);
}

export function Converter() {
  const [url, setUrl] = useState("");
  const [inputError, setInputError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [runId, setRunId] = useState(0);
  const controller = useRef<AbortController | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (controller.current) return; // 중복 요청 방지
    if (!parseHttpUrl(url)) {
      setInputError(true);
      return;
    }

    const abort = new AbortController();
    controller.current = abort;
    setInputError(false);
    setError(null);
    setResult(null);
    setLoading(true);
    try {
      const response = await fetch("/api/convert", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: url.trim() }),
        signal: abort.signal,
      });
      const body = await response.json().catch(() => ({}));
      if (abort.signal.aborted) return;
      if (response.ok) {
        setResult(body as Result);
        setRunId((id) => id + 1);
      } else {
        setError(body?.error in ERRORS ? (body.error as ErrorCode) : "fetch-failed");
      }
    } catch {
      if (!abort.signal.aborted) setError("fetch-failed");
    } finally {
      if (controller.current === abort) {
        controller.current = null;
        setLoading(false);
      }
    }
  }

  function clear() {
    controller.current?.abort();
    controller.current = null;
    setUrl("");
    setInputError(false);
    setError(null);
    setResult(null);
    setLoading(false);
  }

  const meta = result
    ? [
        result.author && (
          <span key="author">
            저자 <b className="font-medium text-foreground">{result.author}</b>
          </span>
        ),
        result.published && <span key="published">{formatPublished(result.published)}</span>,
        result.wordCount > 0 && <span key="words">약 {result.wordCount.toLocaleString("ko-KR")}단어</span>,
      ].filter(Boolean)
    : [];

  return (
    <div className="flex flex-col gap-6">
      <form noValidate onSubmit={submit} className="flex flex-col gap-2">
        <label htmlFor="url" className="text-sm font-medium">
          페이지 URL
        </label>
        <div className="flex flex-wrap gap-2 sm:flex-nowrap">
          <div className="relative min-w-0 basis-full sm:basis-auto sm:flex-1">
            <Input
              id="url"
              type="url"
              inputMode="url"
              autoComplete="off"
              placeholder="https://example.com/article"
              className="pr-9"
              value={url}
              readOnly={loading}
              aria-invalid={inputError}
              aria-describedby="url-msg"
              onChange={(e) => {
                setUrl(e.target.value);
                setInputError(false);
              }}
            />
            {url && (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label="지우기"
                title="지우기"
                className="absolute top-1/2 right-1.5 -translate-y-1/2 text-muted-foreground"
                onClick={clear}
              >
                <XIcon />
              </Button>
            )}
          </div>
          <Button type="submit" disabled={loading || !url.trim()} className="max-sm:flex-1">
            {loading ? "변환 중…" : "변환"}
          </Button>
        </div>
        <p id="url-msg" className={inputError ? "text-[13px] text-destructive" : "text-[13px] text-muted-foreground"}>
          {inputError ? INVALID : HINT}
        </p>
      </form>

      {loading && (
        <Card className="gap-3 p-5" aria-busy="true">
          <div className="flex items-center gap-2 text-[13px] text-muted-foreground">
            <span className="size-3.5 animate-spin rounded-full border-2 border-border border-t-foreground" />
            페이지를 가져와 본문을 정리하는 중입니다…
          </div>
          <Skeleton className="h-3.5 w-2/5" />
          <Skeleton className="h-6 w-[85%]" />
          <Skeleton className="h-3.5 w-[30%]" />
          <Skeleton className="mt-2 h-3" />
          <Skeleton className="h-3 w-[94%]" />
          <Skeleton className="h-3 w-[88%]" />
          <Skeleton className="h-3 w-[70%]" />
        </Card>
      )}

      {error && !loading && (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertTitle>{ERRORS[error].title}</AlertTitle>
          <AlertDescription>{ERRORS[error].description}</AlertDescription>
        </Alert>
      )}

      {!loading && !error && !result && (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FileTextIcon />
            </EmptyMedia>
            <EmptyTitle>아직 변환한 페이지가 없습니다</EmptyTitle>
            <EmptyDescription>블로그 글, 뉴스 기사, 문서 페이지의 주소를 위에 붙여넣어 보세요.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}

      {result && !loading && (
        <Card key={runId} className="gap-0 py-0">
          <article className="flex flex-col">
          <header className="flex flex-col gap-2 border-b px-4 pt-5 pb-4 sm:px-5">
            <div className="flex min-w-0 items-center gap-2 text-[13px] text-muted-foreground">
              {result.favicon ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={result.favicon} alt="" width={16} height={16} className="size-4 flex-none rounded-sm" referrerPolicy="no-referrer" />
              ) : (
                <span className="grid size-4 flex-none place-items-center rounded-sm bg-muted text-[10px] font-bold uppercase">
                  {result.domain.charAt(0)}
                </span>
              )}
              <span className="truncate">
                {result.domain} · {result.url}
              </span>
            </div>
            <h2 className="text-[22px] leading-snug font-semibold tracking-tight wrap-break-word">{result.title}</h2>
            {meta.length > 0 && (
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-muted-foreground">{meta}</div>
            )}
          </header>
          <ExportPanel
            exportMarkdown={buildExportMarkdown({
              title: result.title,
              author: result.author || undefined,
              url: result.url,
              markdown: result.markdown,
            })}
            title={result.title}
            domain={result.domain}
          />
          <MarkdownView markdown={result.markdown} />
          </article>
        </Card>
      )}
    </div>
  );
}
