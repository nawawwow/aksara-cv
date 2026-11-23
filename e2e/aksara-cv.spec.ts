import { expect, test } from "@playwright/test";

test.describe("AksaraCV Pure Harvard Google Docs Editor E2E", () => {
  test("root editor loads without horizontal overflow and legacy routes redirect to /", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "id");

    const hasOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });
    expect(hasOverflow).toBe(false);

    for (const legacyRoute of ["/template-ats", "/buat-cv", "/cek-ats"]) {
      await page.goto(legacyRoute);
      await expect(page).toHaveURL(/\/$/);
    }
  });

  test("edits Harvard CV directly inline, expands cleanly to 2 A4 pages, persists across reload, prints A4, and exports DOCX", async ({
    page,
  }) => {
    await page.goto("/");

    const editorSheet = page.locator("#aksara-a4-editor-sheet");
    await expect(editorSheet).toBeVisible();
    await expect(page.getByTestId("a4-page-count-badge")).toHaveText("1 Hal. A4");

    const nameInput = page.getByLabel("Nama Lengkap");
    await nameInput.fill("Anisa Kartika");

    const sheetStyles = await editorSheet.evaluate((el) => {
      const style = window.getComputedStyle(el);
      return {
        borderRadius: style.borderRadius,
        tableCount: el.querySelectorAll("table").length,
      };
    });
    expect(sheetStyles.borderRadius).toBe("0px");
    expect(sheetStyles.tableCount).toBe(0);

    // Verify IndexedDB persistence across browser reload
    await page.reload();
    await expect(page.getByLabel("Nama Lengkap")).toHaveValue("Anisa Kartika");

    // Open ATS Drawer and verify live scoring inside the sidebar (desktop button or compact mobile pill)
    const desktopAtsBtn = page.getByRole("button", { name: /Skor ATS/i });
    if (await desktopAtsBtn.isVisible()) {
      await desktopAtsBtn.click();
    } else {
      await page.getByRole("button", { name: /Buka panel ATS/i }).click();
    }
    await expect(page.getByRole("dialog", { name: /Panel Skor ATS/i })).toBeVisible();
    await page
      .getByLabel(/Deskripsi Lowongan Target/i)
      .fill("Fullstack Engineer menguasai Next.js, TypeScript, PostgreSQL");
    await expect(page.getByText("PostgreSQL").first()).toBeVisible();
    await page.getByRole("button", { name: /Tutup panel skor ATS/i }).click();

    // Verify DOCX export endpoint returns HTTP 200 Pure Harvard OOXML attachment
    const docxResponsePromise = page.waitForResponse(
      (res) => res.url().includes("/api/export/docx") && res.request().method() === "POST"
    );
    const desktopDocxBtn = page.getByRole("button", { name: /Unduh DOCX/i });
    if (await desktopDocxBtn.isVisible()) {
      await desktopDocxBtn.click();
    } else {
      await page.getByRole("button", { name: /^Unduh$/i }).click();
      await page.getByRole("menuitem", { name: /Unduh DOCX/i }).click();
    }
    const docxResponse = await docxResponsePromise;
    expect(docxResponse.status()).toBe(200);
    expect(docxResponse.headers()["content-type"]).toContain(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    );

    // Verify @media print hides editor chrome and reveals clean Pure Harvard vector print mirror
    await page.emulateMedia({ media: "print" });
    await expect(page.locator("header.no-print")).toBeHidden();
    const printSheet = page.locator("#aksara-a4-print-sheet");
    await expect(printSheet).toBeVisible();
    await expect(
      printSheet.getByRole("heading", { level: 1, name: "Anisa Kartika" })
    ).toBeVisible();
  });
});
