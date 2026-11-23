import { expect, test } from "@playwright/test";

test("root route loads directly into the Pure Harvard inline CV editor without horizontal overflow", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page.locator("html")).toHaveAttribute("lang", "id");
  await expect(page.locator("#aksara-a4-editor-sheet")).toBeVisible();
  await expect(page.getByLabel("Nama Lengkap")).toBeVisible();

  const hasOverflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth > document.documentElement.clientWidth;
  });
  expect(hasOverflow).toBe(false);
});
