import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";

const toastSuccess = vi.fn();
const toastError = vi.fn();
vi.mock("sonner", () => ({
  toast: { success: (...a: unknown[]) => toastSuccess(...a), error: (...a: unknown[]) => toastError(...a) },
  Toaster: () => null,
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
const saveArticle = vi.fn();
vi.mock("@/app/saved/actions", () => ({ saveArticle: (...a: unknown[]) => saveArticle(...a) }));

import { Converter } from "@/components/converter";

const RESULT = {
  title: "대규모 트래픽 이야기",
  author: "김서연",
  domain: "blog.example.com",
  favicon: "",
  published: "2026-11-28",
  wordCount: 3184,
  markdown: "첫 문단입니다.\n\n## 소제목\n\n- 하나\n- 둘\n\n[링크](https://example.com/x)\n\n```ts\nconst a = 1;\n```\n\n![그림](https://example.com/i.png)",
  url: "https://blog.example.com/p/1",
};

const fetchMock = vi.fn();
const writeText = vi.fn();
const windowOpen = vi.fn();

function respond(body: unknown, status = 200) {
  fetchMock.mockResolvedValueOnce(
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }),
  );
}

async function convert(user: ReturnType<typeof userEvent.setup>, url = "https://blog.example.com/p/1") {
  await user.type(screen.getByLabelText("페이지 URL"), url);
  await user.click(screen.getByRole("button", { name: "변환" }));
}

let user: ReturnType<typeof userEvent.setup>;

beforeEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  fetchMock.mockReset();
  writeText.mockReset();
  writeText.mockResolvedValue(undefined);
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("open", windowOpen);
  user = userEvent.setup();
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
});

describe("입력과 지우기", () => {
  test("초기에는 변환 버튼이 비활성이고 빈 상태 안내가 보인다", () => {
    render(<Converter />);
    expect(screen.getByRole("button", { name: "변환" })).toBeDisabled();
    expect(screen.getByText("아직 변환한 페이지가 없습니다")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "복사하기" })).not.toBeInTheDocument();
  });

  test("http·https가 아니거나 URL이 아니면 요청 없이 입력 오류를 보여준다", async () => {
    render(<Converter />);
    await convert(user, "ftp://example.com/file");
    expect(screen.getByText("http:// 또는 https://로 시작하는 올바른 주소를 입력해 주세요.")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("지우기는 입력, 결과, 프롬프트, 직접 입력 텍스트를 모두 초기화한다", async () => {
    respond(RESULT);
    render(<Converter />);
    await convert(user);
    await screen.findByRole("heading", { name: RESULT.title });
    await user.click(screen.getByRole("button", { name: "직접 입력" }));
    await user.type(screen.getByLabelText("직접 입력 프롬프트"), "표로 정리해줘");

    await user.click(screen.getByRole("button", { name: "지우기" }));

    expect(screen.getByLabelText("페이지 URL")).toHaveValue("");
    expect(screen.queryByRole("heading", { name: RESULT.title })).not.toBeInTheDocument();
    expect(screen.getByText("아직 변환한 페이지가 없습니다")).toBeInTheDocument();
    expect(screen.queryByLabelText("직접 입력 프롬프트")).not.toBeInTheDocument();
  });

  test("오류 뒤에 지우기를 누르면 오류 메시지도 사라진다", async () => {
    respond({ error: "fetch-failed" }, 502);
    render(<Converter />);
    await convert(user);
    await screen.findByText("페이지를 가져오지 못했습니다");
    await user.click(screen.getByRole("button", { name: "지우기" }));
    expect(screen.queryByText("페이지를 가져오지 못했습니다")).not.toBeInTheDocument();
  });
});

describe("변환", () => {
  test("서버에 URL을 보내고 제목·저자 헤더와 렌더링된 Markdown을 보여준다", async () => {
    respond(RESULT);
    render(<Converter />);
    await convert(user);

    expect(await screen.findByRole("heading", { name: RESULT.title })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/convert",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ url: "https://blog.example.com/p/1" }) }),
    );
    expect(screen.getByText("김서연")).toBeInTheDocument();
    expect(screen.getByText("약 3,184단어")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "소제목" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "링크" })).toHaveAttribute("href", "https://example.com/x");
    expect(screen.getByText("const a = 1;")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "그림" })).toHaveAttribute("src", "https://example.com/i.png");
  });

  test("저자가 없으면 저자 표시를 생략한다", async () => {
    respond({ ...RESULT, author: "" });
    render(<Converter />);
    await convert(user);
    await screen.findByRole("heading", { name: RESULT.title });
    expect(screen.queryByText("저자")).not.toBeInTheDocument();
  });

  test.each([
    ["2026-11-28", "2026년 11월 28일"],
    ["2026-12-16T08:00:00+09:00", "2026년 12월 16일"],
    ["December 4, 2026", "2026년 12월 4일"],
  ])("게시일 %s은 페이지에 적힌 날짜 그대로 보여준다", async (published, expected) => {
    vi.stubEnv("TZ", "Asia/Seoul");
    respond({ ...RESULT, published });
    render(<Converter />);
    await convert(user);
    expect(await screen.findByText(expected)).toBeInTheDocument();
  });

  test("각주 링크는 같은 탭에서 이동하고, 외부 링크만 새 탭으로 연다", async () => {
    respond({ ...RESULT, markdown: "본문[^1] [외부](https://example.com/x)\n\n[^1]: 각주 내용" });
    render(<Converter />);
    await convert(user);
    expect(await screen.findByRole("link", { name: "1" })).not.toHaveAttribute("target");
    expect(screen.getByRole("link", { name: "외부" })).toHaveAttribute("target", "_blank");
  });

  test("본문의 원시 HTML과 스크립트는 실행되지 않는다", async () => {
    respond({ ...RESULT, markdown: '<script>window.__pwned = 1</script>\n\n<img src=x onerror="window.__pwned = 1">\n\n[x](javascript:alert(1))' });
    const { container } = render(<Converter />);
    await convert(user);
    await screen.findByRole("heading", { name: RESULT.title });
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("[onerror]")).toBeNull();
    expect(container.querySelector('a[href^="javascript"]')).toBeNull();
  });

  test("변환 중에는 loading이 보이고 중복 요청이 막힌다", async () => {
    let resolve!: (r: Response) => void;
    fetchMock.mockReturnValueOnce(new Promise<Response>((r) => (resolve = r)));
    render(<Converter />);
    await convert(user);

    const button = screen.getByRole("button", { name: "변환 중…" });
    expect(button).toBeDisabled();
    expect(screen.getByText("페이지를 가져와 본문을 정리하는 중입니다…")).toBeInTheDocument();
    fireEvent.submit(screen.getByLabelText("페이지 URL").closest("form")!);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    resolve(new Response(JSON.stringify(RESULT), { status: 200 }));
    await screen.findByRole("heading", { name: RESULT.title });
  });

  test.each([
    ["fetch-failed", "페이지를 가져오지 못했습니다"],
    ["empty", "본문을 찾지 못했습니다"],
    ["not-html", "HTML 문서가 아닙니다"],
    ["blocked", "허용하지 않는 주소입니다"],
  ])("%s 오류는 원인을 구분해 보여주고 URL을 유지한다", async (code, title) => {
    respond({ error: code }, 502);
    render(<Converter />);
    await convert(user);
    expect(await screen.findByText(title)).toBeInTheDocument();
    expect(screen.getByLabelText("페이지 URL")).toHaveValue("https://blog.example.com/p/1");
  });

  test("네트워크 자체가 실패해도 가져오지 못함으로 안내한다", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    render(<Converter />);
    await convert(user);
    expect(await screen.findByText("페이지를 가져오지 못했습니다")).toBeInTheDocument();
  });

  test("새 URL을 변환하면 이전 결과가 교체된다", async () => {
    respond(RESULT);
    respond({ ...RESULT, title: "두 번째 글" });
    render(<Converter />);
    await convert(user);
    await screen.findByRole("heading", { name: RESULT.title });

    await user.clear(screen.getByLabelText("페이지 URL"));
    await user.type(screen.getByLabelText("페이지 URL"), "https://blog.example.com/p/2");
    await user.click(screen.getByRole("button", { name: "변환" }));

    expect(await screen.findByRole("heading", { name: "두 번째 글" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: RESULT.title })).not.toBeInTheDocument();
  });

  test("오류 뒤에 다시 변환하면 오류가 사라지고 결과가 나온다", async () => {
    respond({ error: "fetch-failed" }, 502);
    respond(RESULT);
    render(<Converter />);
    await convert(user);
    await screen.findByText("페이지를 가져오지 못했습니다");
    await user.click(screen.getByRole("button", { name: "변환" }));
    await screen.findByRole("heading", { name: RESULT.title });
    expect(screen.queryByText("페이지를 가져오지 못했습니다")).not.toBeInTheDocument();
  });
});

describe("프롬프트와 내보내기", () => {
  const EXPORTED = `# ${RESULT.title}\n\n김서연 · ${RESULT.url}\n\n${RESULT.markdown}`;

  async function showResult() {
    respond(RESULT);
    render(<Converter />);
    await convert(user);
    await screen.findByRole("heading", { name: RESULT.title });
  }

  test("기본값은 선택 안 함이고, 프롬프트 칩을 다시 누르면 선택이 풀린다", async () => {
    await showResult();
    const chip = screen.getByRole("button", { name: "요약해줘" });
    expect(chip).toHaveAttribute("aria-pressed", "false");
    await user.click(chip);
    expect(chip).toHaveAttribute("aria-pressed", "true");
    await user.click(chip);
    expect(chip).toHaveAttribute("aria-pressed", "false");
  });

  test("프롬프트 없이 복사하면 내보내기용 Markdown만 복사하고 완료를 알린다", async () => {
    await showResult();
    await user.click(screen.getByRole("button", { name: "복사하기" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(EXPORTED));
    expect(toastSuccess).toHaveBeenCalled();
  });

  test("프리셋을 고르면 프롬프트 + 빈 줄 + Markdown을 복사한다", async () => {
    await showResult();
    await user.click(screen.getByRole("button", { name: "요약해줘" }));
    await user.click(screen.getByRole("button", { name: "복사하기" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(`요약해줘\n\n${EXPORTED}`));
  });

  test("직접 입력은 입력란이 나타나고 다른 항목으로 바꾸면 사라진다", async () => {
    await showResult();
    await user.click(screen.getByRole("button", { name: "직접 입력" }));
    await user.type(screen.getByLabelText("직접 입력 프롬프트"), "표로 정리해줘");
    await user.click(screen.getByRole("button", { name: "복사하기" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(`표로 정리해줘\n\n${EXPORTED}`));

    await user.click(screen.getByRole("button", { name: "쉽게 설명해줘" }));
    expect(screen.queryByLabelText("직접 입력 프롬프트")).not.toBeInTheDocument();
  });

  test("직접 입력이 비어 있으면 프롬프트 없이 내보낸다", async () => {
    await showResult();
    await user.click(screen.getByRole("button", { name: "직접 입력" }));
    await user.click(screen.getByRole("button", { name: "복사하기" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(EXPORTED));
  });

  test("ChatGPT로 열기는 복사를 마친 뒤 새 탭으로 chatgpt.com을 연다", async () => {
    await showResult();
    await user.click(screen.getByRole("button", { name: "요약해줘" }));
    await user.click(screen.getByRole("button", { name: /ChatGPT로 열기/ }));
    await waitFor(() => expect(windowOpen).toHaveBeenCalledWith("https://chatgpt.com/", "_blank", "noopener,noreferrer"));
    expect(writeText).toHaveBeenCalledWith(`요약해줘\n\n${EXPORTED}`);
    expect(writeText.mock.invocationCallOrder[0]).toBeLessThan(windowOpen.mock.invocationCallOrder[0]);
    expect(toastSuccess).toHaveBeenCalled();
  });

  test("Claude로 열기는 claude.ai/new를 연다", async () => {
    await showResult();
    await user.click(screen.getByRole("button", { name: /Claude로 열기/ }));
    await waitFor(() => expect(windowOpen).toHaveBeenCalledWith("https://claude.ai/new", "_blank", "noopener,noreferrer"));
  });

  test("클립보드 접근이 거부되면 안내하고 새 탭은 열지 않는다", async () => {
    await showResult();
    writeText.mockRejectedValueOnce(new DOMException("denied", "NotAllowedError"));
    await user.click(screen.getByRole("button", { name: /ChatGPT로 열기/ }));
    await waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(windowOpen).not.toHaveBeenCalled();
  });

  test("다운로드는 프롬프트 없이 제목으로 만든 .md 파일을 저장한다", async () => {
    await showResult();
    await user.click(screen.getByRole("button", { name: "요약해줘" }));
    const createObjectURL = vi.fn(() => "blob:x");
    const revokeObjectURL = vi.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe(`${RESULT.title}.md`);
    });

    await user.click(screen.getByRole("button", { name: ".md 다운로드" }));

    expect(click).toHaveBeenCalledTimes(1);
    const blob = (createObjectURL.mock.calls[0] as unknown as [Blob])[0];
    expect(await blob.text()).toBe(EXPORTED);
    click.mockRestore();
  });

  test("내보내기 영역은 제목 헤더와 본문 사이에 있다", async () => {
    await showResult();
    const heading = screen.getByRole("heading", { name: RESULT.title });
    const copy = screen.getByRole("button", { name: "복사하기" });
    const body = screen.getByRole("heading", { name: "소제목" });
    expect(heading.compareDocumentPosition(copy) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(copy.compareDocumentPosition(body) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(copy.closest("article")!).getByRole("button", { name: "요약해줘" })).toBeInTheDocument();
  });
});

describe("저장", () => {
  test("로그인하지 않았으면 결과에 '로그인하고 저장' 링크가 보이고 변환은 그대로 된다", async () => {
    respond(RESULT);
    render(<Converter />);
    await convert(user);

    const link = await screen.findByRole("link", { name: "로그인하고 저장" });
    expect(link).toHaveAttribute("href", "/auth/login?next=/");
    expect(saveArticle).not.toHaveBeenCalled();
  });

  test("변환만으로는 저장하지 않고, 저장을 누르면 보이는 결과 그대로 보낸다", async () => {
    saveArticle.mockResolvedValue({ status: "saved" });
    respond(RESULT);
    render(<Converter isSignedIn />);
    await convert(user);

    await screen.findByRole("heading", { name: RESULT.title });
    expect(saveArticle).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "저장" }));
    expect(saveArticle).toHaveBeenCalledWith(RESULT);
    expect(await screen.findByRole("button", { name: "저장됨" })).toBeDisabled();
  });

  test("저장한 뒤 같은 주소를 다시 변환하면 다시 저장할 수 있는 상태로 보인다", async () => {
    saveArticle.mockResolvedValue({ status: "saved" });
    respond(RESULT);
    respond(RESULT);
    render(<Converter isSignedIn />);
    await convert(user);
    await user.click(await screen.findByRole("button", { name: "저장" }));
    await screen.findByRole("button", { name: "저장됨" });

    await user.click(screen.getByRole("button", { name: "변환" }));

    expect(await screen.findByRole("button", { name: "저장" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "저장됨" })).not.toBeInTheDocument();
  });
});
