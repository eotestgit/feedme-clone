import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";

const toastError = vi.fn();
const toastSuccess = vi.fn();
vi.mock("sonner", () => ({
  toast: { error: (...a: unknown[]) => toastError(...a), success: (...a: unknown[]) => toastSuccess(...a) },
}));

const push = vi.fn();
const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }) }));

const deleteArticle = vi.fn();
vi.mock("@/app/saved/actions", () => ({ deleteArticle: (...a: unknown[]) => deleteArticle(...a) }));

import { DeleteArticleButton } from "@/components/delete-article-button";

const ID = "6f1c2c52-0b4e-4f6e-9a55-3c1f6d7b8a90";

beforeEach(() => {
  vi.clearAllMocks();
});

async function openDialog() {
  await userEvent.click(screen.getByRole("button", { name: "삭제" }));
  return await screen.findByRole("alertdialog");
}

test("삭제를 누르면 확인 전에는 지우지 않는다", async () => {
  render(<DeleteArticleButton id={ID} title="글 제목" />);
  const dialog = await openDialog();
  expect(within(dialog).getByText(/글 제목/)).toBeInTheDocument();
  expect(deleteArticle).not.toHaveBeenCalled();
});

test("취소하면 지우지 않고 닫는다", async () => {
  render(<DeleteArticleButton id={ID} title="글" />);
  const dialog = await openDialog();
  await userEvent.click(within(dialog).getByRole("button", { name: "취소" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  expect(deleteArticle).not.toHaveBeenCalled();
});

test("확인하면 지우고 목록을 새로 그린다", async () => {
  deleteArticle.mockResolvedValue({ status: "deleted" });
  render(<DeleteArticleButton id={ID} title="글" />);
  const dialog = await openDialog();
  await userEvent.click(within(dialog).getByRole("button", { name: "삭제" }));

  await waitFor(() => expect(deleteArticle).toHaveBeenCalledWith(ID));
  await waitFor(() => expect(refresh).toHaveBeenCalled());
  expect(push).not.toHaveBeenCalled();
});

test("redirectTo가 있으면 지운 뒤 그 주소로 이동한다", async () => {
  deleteArticle.mockResolvedValue({ status: "deleted" });
  render(<DeleteArticleButton id={ID} title="글" redirectTo="/saved" />);
  const dialog = await openDialog();
  await userEvent.click(within(dialog).getByRole("button", { name: "삭제" }));

  await waitFor(() => expect(push).toHaveBeenCalledWith("/saved"));
});

test("삭제에 실패하면 안내를 보여주고 이동하지 않는다", async () => {
  deleteArticle.mockResolvedValue({ status: "error" });
  render(<DeleteArticleButton id={ID} title="글" redirectTo="/saved" />);
  const dialog = await openDialog();
  await userEvent.click(within(dialog).getByRole("button", { name: "삭제" }));

  await waitFor(() => expect(toastError).toHaveBeenCalledWith(expect.stringContaining("삭제하지 못했습니다")));
  expect(push).not.toHaveBeenCalled();
});
