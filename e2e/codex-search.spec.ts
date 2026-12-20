import { expect, test } from "@playwright/test";

test.describe("Codex search, filtering, and pagination via URL searchParams", () => {
  test("searches monsters by query and filters items by category in URL searchParams", async ({
    page,
  }) => {
    await page.goto("/codex");

    await expect(
      page.getByRole("heading", { name: "World Encyclopedia (Codex)" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /Monsters & Bosses/i }),
    ).toBeVisible();

    // Live-search for Boss Warlordz on the default monsters tab (debounced 320ms)
    const searchInput = page.getByLabel("Search by name or Lore");
    await searchInput.fill("Warlordz");

    await expect(page).toHaveURL(/\/codex\?(?:tab=monsters&)?q=Warlordz/);
    await expect(
      page.getByRole("list", { name: "Codex monster list" }).getByRole("button"),
    ).toHaveCount(1);
    await expect(page.getByText("Warlordz").first()).toBeVisible();

    // Clear search, switch to Items tab, and filter by POTION category
    await searchInput.fill("");
    await expect(page).toHaveURL(/\/codex(?:\?tab=monsters)?$/);

    await page.getByRole("link", { name: /Items/i }).click();
    await expect(page).toHaveURL(/\/codex\?tab=items$/);
    await expect(
      page.getByRole("heading", { name: /Items & Equipment/i }),
    ).toBeVisible();

    await page.locator("#codex-category").click();
    await page.getByRole("option", { name: "Potion" }).click();

    await expect(page).toHaveURL(/\/codex\?tab=items&category=POTION/);
    await expect(page.getByRole("heading", { name: "HP Potion" })).toBeVisible();
    await expect(page.getByText("Rusty Sword")).toHaveCount(0);
  });

  test("paginates items via URL searchParams and preserves page state after reload", async ({
    page,
  }) => {
    await page.goto("/codex?tab=items");

    const paginationNav = page.getByRole("navigation", {
      name: "Codex pagination",
    });
    await expect(
      page.getByRole("list", { name: "Codex item list" }).getByRole("button"),
    ).toHaveCount(6);
    await expect(paginationNav.getByText(/^Page 1 \//)).toBeVisible();

    await page.getByRole("link", { name: "Page 2" }).click();
    await expect(page).toHaveURL(/\/codex\?tab=items&page=2/);
    await expect(paginationNav.getByText(/^Page 2 \//)).toBeVisible();

    await page.reload();
    await expect(page).toHaveURL(/\/codex\?tab=items&page=2/);
    await expect(paginationNav.getByText(/^Page 2 \//)).toBeVisible();
  });
});
