import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";

const toastError = vi.fn();
vi.mock("sonner", () => ({ toast: { error: (...a: unknown[]) => toastError(...a), success: vi.fn() } }));

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));

const saveArticle = vi.fn();
vi.mock("@/app/saved/actions", () => ({ saveArticle: (...a: unknown[]) => saveArticle(...a) }));

import { SaveButton } from "@/components/save-button";

const ARTICLE = {
  title: "글",
  author: "저자",
  domain: "example.com",
  favicon: "",
  published: "2026-11-28",
  wordCount: 10,
  markdown: "본문",
  url: "https://example.com/post",
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("로그인하지 않은 경우", () => {
  test("저장 대신 로그인 화면으로 가는 링크를 보여준다", () => {
    render(<SaveButton article={ARTICLE} isSignedIn={false} />);
    const link = screen.getByRole("link", { name: "로그인하고 저장" });
    expect(link).toHaveAttribute("href", "/auth/login?next=/");
    expect(screen.queryByRole("button", { name: "저장" })).not.toBeInTheDocument();
  });
});

describe("로그인한 경우", () => {
  test("저장을 누르면 변환 결과를 서버에 보내고 '저장됨'으로 바뀐다", async () => {
    saveArticle.mockResolvedValue({ status: "saved" });
    render(<SaveButton article={ARTICLE} isSignedIn />);

    await userEvent.click(screen.getByRole("button", { name: "저장" }));

    expect(saveArticle).toHaveBeenCalledWith(ARTICLE);
    const done = await screen.findByRole("button", { name: "저장됨" });
    expect(done).toBeDisabled();
  });

  test("저장하는 동안에는 비활성화되어 중복 저장되지 않는다", async () => {
    let finish: (value: unknown) => void = () => {};
    saveArticle.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    render(<SaveButton article={ARTICLE} isSignedIn />);

    await userEvent.click(screen.getByRole("button", { name: "저장" }));
    const busy = screen.getByRole("button", { name: "저장 중…" });
    expect(busy).toBeDisabled();
    await userEvent.click(busy);
    expect(saveArticle).toHaveBeenCalledTimes(1);

    finish({ status: "saved" });
    await screen.findByRole("button", { name: "저장됨" });
  });

  test("저장에 실패하면 안내를 보여주고 다시 저장할 수 있다", async () => {
    saveArticle.mockResolvedValueOnce({ status: "error" });
    render(<SaveButton article={ARTICLE} isSignedIn />);

    await userEvent.click(screen.getByRole("button", { name: "저장" }));

    await waitFor(() => expect(toastError).toHaveBeenCalledWith(expect.stringContaining("저장하지 못했습니다")));
    const retry = screen.getByRole("button", { name: "저장" });
    expect(retry).toBeEnabled();

    saveArticle.mockResolvedValueOnce({ status: "saved" });
    await userEvent.click(retry);
    await screen.findByRole("button", { name: "저장됨" });
  });

  test("세션이 만료되어 unauthorized가 오면 로그인 화면으로 보낸다", async () => {
    saveArticle.mockResolvedValue({ status: "unauthorized" });
    render(<SaveButton article={ARTICLE} isSignedIn />);

    await userEvent.click(screen.getByRole("button", { name: "저장" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/auth/login?next=/"));
  });
});
