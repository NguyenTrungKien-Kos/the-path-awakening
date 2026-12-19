import { expect, test } from "@playwright/test";

test("registers a new Player, starts Save I, completes Intro Cutscene, and enters Shivering Candle HUD", async ({
  page,
}) => {
  const uniqueSuffix = `${Date.now()}-${Math.floor(Math.random() * 10_000)}`;
  const email = `e2e-player-${uniqueSuffix}@example.com`;
  const password = "PlayerE2EPass123!";
  const characterName = `E2E Adventurer ${Date.now() % 10_000}`;

  // 1. Register a brand-new Player account via the parchment scroll
  await page.goto("/register");
  await page.getByLabel(/DISPLAY NAME/i).fill("E2E Adventurer");
  await page.getByLabel("EMAIL", { exact: true }).fill(email);
  await page.getByLabel("PASSWORD", { exact: true }).fill(password);
  await page.getByRole("button", { name: "CREATE ACCOUNT" }).click();

  await expect(page).toHaveURL(/\/saves$/, { timeout: 15_000 });
  await expect(
    page.getByRole("heading", { name: "THE PATH AWAKENING" }),
  ).toBeVisible();

  // 2. Select Save I scroll and click < GAME START >
  await page.getByRole("button", { name: /^Select Save I \(/i }).click();
  await page.getByRole("button", { name: /GAME START/i }).click();
  await expect(page).toHaveURL(/\/play\/.+/, { timeout: 15_000 });
  const playUrl = page.url();

  // 3. Play through all 6 Intro Cutscene slides & lock in character name
  await expect(
    page.getByRole("button", { name: "Skip cutscene" }),
  ).toBeVisible();

  for (let slide = 1; slide <= 6; slide++) {
    await expect(page.getByText(`${slide} / 6`)).toBeVisible();
    const continueButton = page.getByRole("button", { name: /CONTINUE/i });
    if (await continueButton.isDisabled()) {
      await page.locator('[aria-live="polite"]').click();
    }
    await expect(continueButton).toBeEnabled();
    await continueButton.click();
  }

  const nameInput = page.locator("#character-name-input");
  await expect(nameInput).toBeVisible();
  await nameInput.fill(characterName);
  await page.getByRole("button", { name: "Confirm & Enter Game" }).click();

  // 4. Verify Shivering Candle HUD shows Character Name, HP, MN, and Coin
  const hudHeader = page.locator(
    'header[aria-label="Character status and HUD controls"]',
  );
  await expect(hudHeader).toBeVisible({ timeout: 15_000 });
  await expect(hudHeader.getByText(characterName)).toBeVisible();
  await expect(hudHeader.getByText("Shivering Candle")).toBeVisible();
  await expect(
    hudHeader.getByRole("progressbar", { name: "HP Bar" }),
  ).toBeVisible();
  await expect(hudHeader.getByText("100/100")).toBeVisible();
  await expect(
    hudHeader.getByRole("progressbar", { name: "Mana Bar" }),
  ).toBeVisible();
  await expect(hudHeader.getByText("60/60")).toBeVisible();
  await expect(hudHeader.getByLabel("Coin balance: 0")).toBeVisible();

  // 5. Return to /saves and verify Save I -> < GAME START > enters Shivering Candle
  await hudHeader
    .getByRole("link", { name: "Exit to Save Slots" })
    .click();
  await expect(page).toHaveURL(/\/saves$/, { timeout: 15_000 });
  const backToSavesBtn = page.getByRole("button", { name: "Back to Save Slots" });
  const occupiedSaveOneBtn = page.getByRole("button", { name: /^Select Save I:/i });
  await backToSavesBtn
    .or(occupiedSaveOneBtn)
    .first()
    .waitFor({ state: "visible", timeout: 15_000 });
  if (await backToSavesBtn.isVisible()) {
    await backToSavesBtn.click();
  }
  await expect(occupiedSaveOneBtn).toBeVisible();
  await occupiedSaveOneBtn.click();
  await page.getByRole("button", { name: /GAME START/i }).click();
  await expect(page).toHaveURL(playUrl, { timeout: 15_000 });
  await expect(
    page
      .locator(
        'header[aria-label="Character status and HUD controls"]',
      )
      .getByText(characterName),
  ).toBeVisible({ timeout: 15_000 });
});
