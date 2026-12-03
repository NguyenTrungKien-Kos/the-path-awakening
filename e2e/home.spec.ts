import { expect, test } from "@playwright/test";

test("home title screen renders world lore, game entry, and codex link", async ({
  page,
}) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: "The Path Awakening" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Huyền sử 12 Vị Thần" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Vào game/i }),
  ).toHaveAttribute("href", "/saves");
  await expect(
    page.getByRole("link", { name: /Tra cứu Codex/i }),
  ).toHaveAttribute("href", "/codex");
});

test("auth pages display login/register forms and open registration note", async ({
  page,
}) => {
  await page.goto("/register");

  await expect(
    page.getByRole("heading", { name: "Đăng ký Nhà Thám Hiểm" }),
  ).toBeVisible();
  await expect(
    page.getByText(/bất kỳ email đúng định dạng/i),
  ).toBeVisible();

  await page.getByRole("link", { name: "Đăng nhập ngay" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(
    page.getByRole("heading", { name: "Đăng nhập Hành Trình" }),
  ).toBeVisible();
});
