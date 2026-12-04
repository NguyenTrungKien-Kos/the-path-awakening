import { expect, test } from "@playwright/test";

test("home title screen renders THE PATH AWAKENING, parchment login scroll, and codex link", async ({
  page,
}) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: "THE PATH AWAKENING" }),
  ).toBeVisible();
  await expect(page.getByLabel("EMAIL")).toBeVisible();
  await expect(page.getByLabel("PASSWORD")).toBeVisible();
  await expect(page.getByRole("button", { name: "LOGIN" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "CREATE ACCOUNT" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /Codex/i })).toHaveAttribute(
    "href",
    "/codex",
  );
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
