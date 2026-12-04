import { expect, test } from "@playwright/test";

test("registers a new Player, starts Save I, completes Intro Cutscene, and enters Shivering Candle HUD", async ({
  page,
}) => {
  const uniqueSuffix = `${Date.now()}-${Math.floor(Math.random() * 10_000)}`;
  const email = `e2e-player-${uniqueSuffix}@example.com`;
  const password = "PlayerE2EPass123!";
  const characterName = "KaelE2E";

  // 1. Register a brand-new Player account
  await page.goto("/register");
  await page.getByLabel(/Tên hiển thị/i).fill("Lữ Khách E2E");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("textbox", { name: /Mật khẩu/i }).fill(password);
  await page.getByRole("button", { name: "Tạo tài khoản & Vào game" }).click();

  await expect(page).toHaveURL(/\/saves$/, { timeout: 15_000 });
  await expect(
    page.getByRole("heading", { name: "Hồ Sơ Phiêu Lưu" }),
  ).toBeVisible();

  // 2. Initialize Save I from /saves
  await page.getByRole("button", { name: "Bắt đầu Save I", exact: true }).click();
  await expect(page).toHaveURL(/\/play\/.+/, { timeout: 15_000 });
  const playUrl = page.url();

  // 3. Play through all 6 Intro Cutscene slides & lock in character name
  await expect(page.getByText("Intro Cutscene", { exact: true })).toBeVisible();

  for (let slide = 1; slide <= 5; slide++) {
    await expect(page.getByText(`${slide} / 6`)).toBeVisible();
    const skipTypingButton = page.getByRole("button", {
      name: "Hiện nhanh chữ",
    });
    if (await skipTypingButton.isVisible()) {
      await skipTypingButton.click();
    }
    const nextButton = page.getByRole("button", { name: "Next", exact: true });
    await expect(nextButton).toBeEnabled();
    await nextButton.click();
  }

  await expect(page.getByText("6 / 6")).toBeVisible();
  const lastSkipButton = page.getByRole("button", { name: "Hiện nhanh chữ" });
  if (await lastSkipButton.isVisible()) {
    await lastSkipButton.click();
  }

  const nameInput = page.locator("#character-name-input");
  await expect(nameInput).toBeVisible();
  await nameInput.fill(characterName);
  await page.getByRole("button", { name: "Xác nhận & Vào game" }).click();

  // 4. Verify Shivering Candle HUD shows Character Name, HP, MN, and Coin
  const hudHeader = page.locator(
    'header[aria-label="Thanh trạng thái nhân vật và điều khiển HUD"]',
  );
  await expect(hudHeader).toBeVisible({ timeout: 15_000 });
  await expect(hudHeader.getByText(characterName)).toBeVisible();
  await expect(hudHeader.getByText("Shivering Candle")).toBeVisible();
  await expect(
    hudHeader.getByRole("progressbar", { name: "Thanh máu HP" }),
  ).toBeVisible();
  await expect(hudHeader.getByText("100/100")).toBeVisible();
  await expect(
    hudHeader.getByRole("progressbar", { name: "Thanh năng lượng Mana" }),
  ).toBeVisible();
  await expect(hudHeader.getByText("60/60")).toBeVisible();
  await expect(hudHeader.getByLabel("Số Coin: 0")).toBeVisible();

  // 5. Return to /saves and verify Save I now exposes "Game Start" back into Shivering Candle
  await hudHeader
    .getByRole("link", { name: "Thoát về danh sách Save Slots" })
    .click();
  await expect(page).toHaveURL(/\/saves$/, { timeout: 15_000 });
  await expect(page.getByRole("main").getByText(characterName)).toBeVisible();

  await page.getByRole("link", { name: "Game Start" }).first().click();
  await expect(page).toHaveURL(playUrl, { timeout: 15_000 });
  await expect(
    page
      .locator(
        'header[aria-label="Thanh trạng thái nhân vật và điều khiển HUD"]',
      )
      .getByText(characterName),
  ).toBeVisible({ timeout: 15_000 });
});
