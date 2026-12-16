import { beforeEach, describe, expect, test, vi } from "vitest";

const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: (...a: unknown[]) => revalidatePath(...a) }));

const getClaims = vi.fn();
const upsert = vi.fn();
const eqCalls: Array<[string, string]> = [];
const deleteResult = vi.fn();

function deleteChain() {
  const chain = {
    eq: (column: string, value: string) => {
      eqCalls.push([column, value]);
      return eqCalls.length % 2 === 0 ? deleteResult() : chain;
    },
  };
  return chain;
}

const from = vi.fn(() => ({ upsert, delete: deleteChain }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getClaims }, from }),
}));

import { deleteArticle, saveArticle } from "@/app/saved/actions";

const INPUT = {
  title: "글",
  author: "저자",
  domain: "example.com",
  favicon: "",
  published: "2026-11-28",
  wordCount: 10,
  markdown: "본문",
  url: "https://example.com/post",
};
const ID = "6f1c2c52-0b4e-4f6e-9a55-3c1f6d7b8a90";

beforeEach(() => {
  vi.clearAllMocks();
  eqCalls.length = 0;
  getClaims.mockResolvedValue({ data: { claims: { sub: "user-1" } } });
  upsert.mockResolvedValue({ error: null });
  deleteResult.mockReturnValue(Promise.resolve({ error: null }));
});

describe("saveArticle", () => {
  test("로그인하지 않았으면 아무것도 저장하지 않고 unauthorized를 돌려준다", async () => {
    getClaims.mockResolvedValue({ data: null });
    await expect(saveArticle(INPUT)).resolves.toEqual({ status: "unauthorized" });
    expect(upsert).not.toHaveBeenCalled();
  });

  test("로그인한 사용자의 글을 사용자·URL 기준으로 upsert하고 목록을 갱신한다", async () => {
    await expect(saveArticle(INPUT)).resolves.toEqual({ status: "saved" });
    expect(from).toHaveBeenCalledWith("saved_articles");
    const [row, options] = upsert.mock.calls[0];
    expect(row).toMatchObject({
      user_id: "user-1",
      url: "https://example.com/post",
      title: "글",
      author: "저자",
      domain: "example.com",
      published: "2026-11-28",
      word_count: 10,
      markdown: "본문",
    });
    expect(typeof row.saved_at).toBe("string");
    expect(options).toEqual({ onConflict: "user_id,url" });
    expect(revalidatePath).toHaveBeenCalledWith("/saved");
  });

  test("클라이언트가 user_id를 실어 보내도 로그인한 사용자의 값으로 저장한다", async () => {
    await saveArticle({ ...INPUT, user_id: "someone-else" } as typeof INPUT);
    expect(upsert.mock.calls[0][0].user_id).toBe("user-1");
  });

  test("입력이 올바르지 않으면 저장하지 않고 error를 돌려준다", async () => {
    await expect(saveArticle({ ...INPUT, markdown: "" })).resolves.toEqual({ status: "error" });
    expect(upsert).not.toHaveBeenCalled();
  });

  test("DB 오류는 error로 돌려주고 목록을 갱신하지 않는다", async () => {
    upsert.mockResolvedValue({ error: { message: "boom" } });
    await expect(saveArticle(INPUT)).resolves.toEqual({ status: "error" });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("deleteArticle", () => {
  test("로그인하지 않았으면 unauthorized", async () => {
    getClaims.mockResolvedValue({ data: null });
    await expect(deleteArticle(ID)).resolves.toEqual({ status: "unauthorized" });
    expect(from).not.toHaveBeenCalled();
  });

  test("UUID가 아닌 id는 DB에 묻지 않고 error", async () => {
    await expect(deleteArticle("abc")).resolves.toEqual({ status: "error" });
    expect(from).not.toHaveBeenCalled();
  });

  test("id와 본인 user_id 두 조건으로 지우고 목록을 갱신한다", async () => {
    await expect(deleteArticle(ID)).resolves.toEqual({ status: "deleted" });
    expect(eqCalls).toEqual([
      ["id", ID],
      ["user_id", "user-1"],
    ]);
    expect(revalidatePath).toHaveBeenCalledWith("/saved");
  });

  test("DB 오류는 error", async () => {
    deleteResult.mockReturnValue(Promise.resolve({ error: { message: "boom" } }));
    await expect(deleteArticle(ID)).resolves.toEqual({ status: "error" });
  });
});
