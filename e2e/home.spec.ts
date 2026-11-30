import { expect, test } from "@playwright/test";

test("home page renders starter heading and documentation link", async ({
  page,
}) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: /To get started, edit the/i }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Documentation" }),
  ).toBeVisible();
});
