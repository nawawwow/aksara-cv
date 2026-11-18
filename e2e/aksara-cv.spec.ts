import { expect, test } from "@playwright/test";

const PUBLIC_ROUTES = ["/", "/buat-cv", "/template-ats", "/cek-ats"];

test.describe("AksaraCV End-to-End Verification", () => {
  test("all public routes load in Bahasa Indonesia without horizontal overflow", async ({
    page,
  }) => {
    for (const route of PUBLIC_ROUTES) {
      await page.goto(route);
      await expect(page.locator("html")).toHaveAttribute("lang", "id");

      const hasOverflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > document.documentElement.clientWidth;
      });
      expect(hasOverflow, `Horizontal overflow detected on ${route}`).toBe(false);
    }
  });

  test("editor updates A4 preview, persists across reload, honors mobile switcher & print CSS, and exports DOCX", async ({
    page,
  }) => {
    await page.goto("/buat-cv");

    const nameInput = page.getByLabel("Nama Lengkap");
    await nameInput.fill("Anisa Kartika");

    const isMobileViewport = (page.viewportSize()?.width ?? 1280) < 1024;
    if (isMobileViewport) {
      const editBtn = page.getByRole("button", { name: /^Edit$/ });
      const previewBtn = page.getByRole("button", { name: /Preview PDF/i });

      const editBox = await editBtn.boundingBox();
      const previewBox = await previewBtn.boundingBox();
      expect(editBox?.height ?? 0).toBeGreaterThanOrEqual(44);
      expect(previewBox?.height ?? 0).toBeGreaterThanOrEqual(44);

      await previewBtn.click();
    }

    const a4Sheet = page.locator("#aksara-a4-sheet");
    await expect(a4Sheet).toBeVisible();
    await expect(a4Sheet.getByRole("heading", { level: 1, name: "Anisa Kartika" })).toBeVisible();

    const sheetStyles = await a4Sheet.evaluate((el) => {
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

    // Verify DOCX export endpoint returns HTTP 200 OOXML attachment
    if (isMobileViewport) {
      await page.getByRole("button", { name: /Preview PDF/i }).click();
    }
    const docxResponsePromise = page.waitForResponse(
      (res) => res.url().includes("/api/export/docx") && res.request().method() === "POST"
    );
    await page.getByRole("button", { name: /Unduh DOCX/i }).click();
    const docxResponse = await docxResponsePromise;
    expect(docxResponse.status()).toBe(200);
    expect(docxResponse.headers()["content-type"]).toContain(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    );

    // Verify @media print hides editor chrome (.no-print) while keeping A4 sheet visible
    await page.emulateMedia({ media: "print" });
    await expect(page.locator("header.no-print")).toBeHidden();
    await expect(a4Sheet).toBeVisible();
  });

  test("template showcase navigates to /buat-cv and /cek-ats evaluates pasted CV", async ({
    page,
  }) => {
    await page.goto("/template-ats");
    await page.getByRole("button", { name: /Pratinjau Modern ATS/i }).click();
    await page
      .getByRole("link", { name: /Gunakan Template/i })
      .first()
      .click();

    await expect(page).toHaveURL(/\/buat-cv\?template=/);

    await page.goto("/cek-ats");
    await page.getByRole("button", { name: /Tempel Teks CV/i }).click();
    await page
      .getByLabel(/Tempel Teks CV Anda/i)
      .fill(
        "Dimas Prasetyo\ndimas@example.id | 081234567890\nPengalaman Kerja\nMengelola proyek migrasi PostgreSQL dan Next.js sehingga latensi turun 35%.\nPendidikan\nS1 Teknik Informatika\nKeahlian\nNext.js, TypeScript, PostgreSQL"
      );
    await page
      .getByLabel(/Deskripsi Lowongan Target/i)
      .fill("Fullstack Engineer menguasai Next.js, TypeScript, PostgreSQL");

    await expect(page.getByText(/ATS \d+\/100/)).toBeVisible();
    await expect(page.getByText("PostgreSQL").first()).toBeVisible();
  });
});
