import { expect, test } from "@playwright/test";

test("home title screen renders THE PATH AWAKENING and parchment login scroll without extra corner links or taglines", async ({
  page,
}) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: "THE PATH AWAKENING" }),
  ).toBeVisible();
  await expect(page.getByLabel("EMAIL", { exact: true })).toBeVisible();
  await expect(page.getByLabel("PASSWORD", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "LOGIN" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "CREATE ACCOUNT" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /Codex/i })).toHaveCount(0);
  await expect(
    page.getByText("The Path Awakening · Shivering Candle"),
  ).toHaveCount(0);
  await expect(page.getByText("2D Pixel Dark Fantasy RPG")).toHaveCount(0);
});

test("auth scroll toggles cleanly between LOGIN and CREATE ACCOUNT", async ({
  page,
}) => {
  await page.goto("/register");

  await expect(
    page.getByRole("heading", { name: "CREATE ACCOUNT" }),
  ).toBeVisible();
  await expect(page.getByLabel(/DISPLAY NAME/i)).toBeVisible();

  await page.getByRole("button", { name: "BACK TO LOGIN" }).click();
  await expect(
    page.getByRole("heading", { name: "ADVENTURER LOGIN" }),
  ).toBeVisible();
});
