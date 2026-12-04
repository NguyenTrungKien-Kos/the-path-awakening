import { expect, test } from "@playwright/test";

test.describe("Codex search, filtering, and pagination via URL searchParams", () => {
  test("searches monsters by query and filters items by category in URL searchParams", async ({
    page,
  }) => {
    await page.goto("/codex");

    await expect(
      page.getByRole("heading", { name: "Từ Điển Thế Giới (Codex)" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /Danh sách Quái vật/i }),
    ).toBeVisible();

    // Search for Boss Warlordz on the default monsters tab
    const searchInput = page.getByLabel("Tìm kiếm theo tên hoặc Lore");
    await searchInput.fill("Warlordz");
    await page.getByRole("button", { name: "Tìm kiếm" }).click();

    await expect(page).toHaveURL(/\/codex\?(?:tab=monsters&)?q=Warlordz/);
    await expect(page.getByText("1 kết quả phù hợp")).toBeVisible();
    await expect(page.getByText("Warlordz").first()).toBeVisible();

    // Clear filter, switch to Items tab, and filter by POTION category
    await page.getByRole("link", { name: "Xóa bộ lọc" }).click();
    await expect(page).toHaveURL(/\/codex(?:\?tab=monsters)?$/);

    await page.getByRole("link", { name: /Vật phẩm \(Items\)/i }).click();
    await expect(page).toHaveURL(/\/codex\?tab=items$/);
    await expect(
      page.getByRole("heading", { name: /Danh sách Vật phẩm/i }),
    ).toBeVisible();

    await page.locator("#codex-category").click();
    await page.getByRole("option", { name: "Thuốc" }).click();

    await expect(page).toHaveURL(/\/codex\?tab=items&category=POTION/);
    await expect(page.getByText("Thuốc Hồi Máu")).toBeVisible();
    await expect(page.getByText("Kiếm Rỉ Sét")).toHaveCount(0);
  });

  test("paginates items via URL searchParams and preserves page state after reload", async ({
    page,
  }) => {
    await page.goto("/codex?tab=items");

    await expect(page.getByText(/Hiển thị 1–6 trên/i)).toBeVisible();

    await page.getByRole("link", { name: "Trang 2" }).click();
    await expect(page).toHaveURL(/\/codex\?tab=items&page=2/);
    await expect(page.getByText(/Hiển thị 7–12 trên/i)).toBeVisible();

    await page.reload();
    await expect(page).toHaveURL(/\/codex\?tab=items&page=2/);
    await expect(page.getByText(/Hiển thị 7–12 trên/i)).toBeVisible();
  });
});
