import { expect, test } from "@playwright/test";

const RESULT = {
  title: "테스트 글",
  author: "김서연",
  domain: "example.com",
  favicon: "",
  published: "2026-11-28",
  wordCount: 120,
  markdown: "첫 문단입니다.\n\n## 소제목\n\n- 하나\n- 둘",
  url: "https://example.com/post",
};

test("URL을 변환하면 헤더와 Markdown이 보이고, 프롬프트를 붙여 복사한다", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.route("**/api/convert", (route) => route.fulfill({ json: RESULT }));
  await page.goto("/");

  await expect(page).toHaveTitle(/Feedme/);
  await expect(page.getByRole("button", { name: "변환" })).toBeDisabled();

  await page.getByLabel("페이지 URL").fill("https://example.com/post");
  await page.getByRole("button", { name: "변환" }).click();

  await expect(page.getByRole("heading", { name: "테스트 글" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "소제목" })).toBeVisible();

  await page.getByRole("button", { name: "요약해줘" }).click();
  await page.getByRole("button", { name: "복사하기" }).click();
  await expect(page.getByText("클립보드에 복사했습니다")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toBe(
    "요약해줘\n\n# 테스트 글\n\n김서연 · https://example.com/post\n\n첫 문단입니다.\n\n## 소제목\n\n- 하나\n- 둘",
  );

  await page.getByRole("button", { name: "지우기" }).click();
  await expect(page.getByText("아직 변환한 페이지가 없습니다")).toBeVisible();
});

test("내부망 주소는 서버가 거부하고 안내한다", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("페이지 URL").fill("http://127.0.0.1/");
  await page.getByRole("button", { name: "변환" }).click();
  await expect(page.getByText("허용하지 않는 주소입니다")).toBeVisible();
});

test("다크모드 토글은 선택을 기억한다", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "다크모드 전환" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
});
