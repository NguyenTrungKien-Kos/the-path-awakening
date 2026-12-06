import { expect, test } from "@playwright/test";

test.describe("RBAC protection & Game Master console", () => {
  test("blocks unauthenticated and PLAYER users from /gm routes", async ({
    page,
  }) => {
    // Unauthenticated access to /gm redirects to /login
    await page.goto("/gm");
    await expect(page).toHaveURL(/\/login/);

    // Log in as seeded PLAYER account
    await page.getByLabel("EMAIL", { exact: true }).fill("player@pathawakening.demo");
    await page.getByLabel("PASSWORD", { exact: true }).fill("Player1234!");
    await page.getByRole("button", { name: "LOGIN" }).click();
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
    await page.getByLabel("EMAIL", { exact: true }).fill("gm@pathawakening.demo");
    await page.getByLabel("PASSWORD", { exact: true }).fill("Master1234!");
    await page.getByRole("button", { name: "LOGIN" }).click();

    await expect(page).toHaveURL(/\/gm$/, { timeout: 15_000 });
    await expect(
      page.getByRole("heading", { name: "Game Master Control Center" }),
    ).toBeVisible();

    // Verify all 3 SVG analytics charts are rendered with accessible labels
    await expect(
      page.getByRole("img", {
        name: /Distribution chart of Flamus, Aquamus, and Bloomus Pathways/i,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("img", {
        name: /Completion funnel chart for the 7 main quests/i,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("img", {
        name: /Character level distribution/i,
      }),
    ).toBeVisible();

    // Navigate to /gm/items and filter for hp-potion
    await page.getByRole("link", { name: "Items" }).click();
    await expect(page).toHaveURL(/\/gm\/items$/, { timeout: 15_000 });

    await page.getByLabel("Search items").fill("hp-potion");
    await page.getByRole("button", { name: "Filter" }).click();
    await expect(page).toHaveURL(/\/gm\/items\?q=hp-potion/);

    const targetRow = page.locator("tbody tr", { hasText: "hp-potion" });
    await expect(targetRow).toBeVisible();

    // Open edit dialog and change buyPrice
    await targetRow.getByRole("button", { name: "Edit" }).click();
    const buyPriceInput = page.getByLabel("Buy Price (Coin)");
    await expect(buyPriceInput).toBeVisible();

    const originalPrice = await buyPriceInput.inputValue();
    const updatedPrice = originalPrice === "25" ? "35" : "25";

    await buyPriceInput.fill(updatedPrice);
    await page.getByRole("button", { name: "Save Changes" }).click();

    await expect(page.getByRole("status")).toContainText("Updated item");
    await expect(targetRow).toContainText(updatedPrice);

    // Reload to verify PostgreSQL persistence
    await page.reload();
    await expect(
      page.locator("tbody tr", { hasText: "hp-potion" }),
    ).toContainText(updatedPrice);

    // Restore original price to keep seeded catalog clean
    await page
      .locator("tbody tr", { hasText: "hp-potion" })
      .getByRole("button", { name: "Edit" })
      .click();
    await page.getByLabel("Buy Price (Coin)").fill(originalPrice);
    await page.getByRole("button", { name: "Save Changes" }).click();
    await expect(page.getByRole("status")).toContainText("Updated item");
  });
});
