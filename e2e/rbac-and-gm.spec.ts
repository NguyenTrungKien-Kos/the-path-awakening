import { expect, test } from "@playwright/test";

test.describe("RBAC protection & Game Master console", () => {
  test("blocks unauthenticated and PLAYER users from /gm routes", async ({
    page,
  }) => {
    // Unauthenticated access to /gm redirects to /login
    await page.goto("/gm");
    await expect(page).toHaveURL(/\/login/);

    // Log in as seeded PLAYER account
    await page.getByLabel("Email").fill("player@pathawakening.demo");
    await page.getByRole("textbox", { name: /Mật khẩu/i }).fill("Player1234!");
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page).toHaveURL(/\/saves$/, { timeout: 15_000 });

    // PLAYER attempting to visit /gm or /gm/items is redirected to /saves
    await page.goto("/gm");
    await expect(page).toHaveURL(/\/saves$/, { timeout: 15_000 });

    await page.goto("/gm/items");
    await expect(page).toHaveURL(/\/saves$/, { timeout: 15_000 });
  });

  test("allows GAME_MASTER to view /gm analytics charts and update item price on /gm/items", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill("gm@pathawakening.demo");
    await page.getByRole("textbox", { name: /Mật khẩu/i }).fill("Master1234!");
    await page.getByRole("button", { name: "Đăng nhập" }).click();

    await expect(page).toHaveURL(/\/gm$/, { timeout: 15_000 });
    await expect(
      page.getByRole("heading", { name: "Trung Tâm Điều Khiển Game Master" }),
    ).toBeVisible();

    // Verify all 3 SVG analytics charts are rendered with accessible labels
    await expect(
      page.getByRole("img", {
        name: /Biểu đồ tỷ lệ phân bố 3 Pathway/i,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("img", {
        name: /Biểu đồ phễu hoàn thành 7 nhiệm vụ chính/i,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("img", {
        name: /Biểu đồ phân bố cấp độ nhân vật/i,
      }),
    ).toBeVisible();

    // Navigate to /gm/items and filter for hp-potion
    await page.getByRole("link", { name: "Vật phẩm" }).click();
    await expect(page).toHaveURL(/\/gm\/items$/, { timeout: 15_000 });

    await page.getByLabel("Tìm kiếm vật phẩm").fill("hp-potion");
    await page.getByRole("button", { name: "Lọc" }).click();
    await expect(page).toHaveURL(/\/gm\/items\?q=hp-potion/);

    const targetRow = page.locator("tbody tr", { hasText: "hp-potion" });
    await expect(targetRow).toBeVisible();

    // Open edit dialog and change buyPrice
    await targetRow.getByRole("button", { name: "Sửa" }).click();
    const buyPriceInput = page.getByLabel("Giá mua (Coin)");
    await expect(buyPriceInput).toBeVisible();

    const originalPrice = await buyPriceInput.inputValue();
    const updatedPrice = originalPrice === "25" ? "35" : "25";

    await buyPriceInput.fill(updatedPrice);
    await page.getByRole("button", { name: "Lưu thay đổi" }).click();

    await expect(page.getByRole("status")).toContainText("Đã cập nhật vật phẩm");
    await expect(targetRow).toContainText(updatedPrice);

    // Reload to verify PostgreSQL persistence
    await page.reload();
    await expect(
      page.locator("tbody tr", { hasText: "hp-potion" }),
    ).toContainText(updatedPrice);

    // Restore original price to keep seeded catalog clean
    await page
      .locator("tbody tr", { hasText: "hp-potion" })
      .getByRole("button", { name: "Sửa" })
      .click();
    await page.getByLabel("Giá mua (Coin)").fill(originalPrice);
    await page.getByRole("button", { name: "Lưu thay đổi" }).click();
    await expect(page.getByRole("status")).toContainText("Đã cập nhật vật phẩm");
  });
});
