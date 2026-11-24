import { expect, test } from "@playwright/test";

test.describe("AksaraCV Pure Harvard Google Docs Editor E2E", () => {
  test("root editor loads cleanly with zero console errors, zero overflow, and legacy routes redirect to /", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "id");

    const hasOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });
    expect(hasOverflow).toBe(false);
    expect(consoleErrors).toEqual([]);

    for (const legacyRoute of ["/template-ats", "/buat-cv", "/cek-ats"]) {
      await page.goto(legacyRoute);
      await expect(page).toHaveURL(/\/$/);
    }
  });

  test("edits Harvard CV inline, allows clearing title, persists across reload on 127.0.0.1, scores ATS with dialog focus trap, exports DOCX, and prints A4", async ({
    page,
  }) => {
    await page.goto("/");

    const editorSheet = page.locator("#aksara-a4-editor-sheet");
    await expect(editorSheet).toBeVisible();
    await expect(page.getByTestId("a4-page-count-badge")).toHaveText("1 Hal. A4");

    // Draft title can be cleared freely and restores default fallback on blur
    const titleInput = page.getByLabel("Judul dokumen draf CV");
    await titleInput.fill("");
    await expect(titleInput).toHaveValue("");
    await titleInput.blur();
    await expect(titleInput).toHaveValue("CV Harvard");

    // Inline full name edit + Harvard geometry checks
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

    // Verify IndexedDB persistence across browser reload (proves 127.0.0.1 hydration works)
    await page.reload();
    await expect(page.getByLabel("Nama Lengkap")).toHaveValue("Anisa Kartika");

    // Open ATS Drawer, verify focus moves inside dialog + body scroll lock, and match JD keywords
    const desktopAtsBtn = page.getByRole("button", { name: /Skor ATS/i });
    if (await desktopAtsBtn.isVisible()) {
      await desktopAtsBtn.click();
    } else {
      await page.getByRole("button", { name: /Buka panel ATS/i }).click();
    }
    const atsDialog = page.getByRole("dialog", { name: /Panel Skor ATS/i });
    await expect(atsDialog).toBeVisible();
    const drawerA11y = await page.evaluate(() => {
      const dialog = document.querySelector('[role="dialog"][aria-label*="Panel Skor ATS"]');
      return {
        focusInside: dialog ? dialog.contains(document.activeElement) : false,
        bodyOverflow: document.body.style.overflow,
      };
    });
    expect(drawerA11y.focusInside).toBe(true);
    expect(drawerA11y.bodyOverflow).toBe("hidden");

    await page
      .getByLabel(/Deskripsi Lowongan Target/i)
      .fill("Fullstack Engineer menguasai Next.js, TypeScript, PostgreSQL");
    await expect(page.getByText("PostgreSQL").first()).toBeVisible();
    await page.getByRole("button", { name: /Tutup panel skor ATS/i }).click();
    await expect(atsDialog).toBeHidden();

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

  test("previews sample CV without horizontal overflow, expands live to 2 A4 pages with zoom invariance, guards destructive reset, and shows error toast", async ({
    page,
  }) => {
    await page.goto("/");

    // Open SamplePreviewModal (desktop Muat Contoh menu or mobile left drawer)
    const desktopSamplesBtn = page.getByRole("button", { name: /Muat Contoh/i });
    if (await desktopSamplesBtn.isVisible()) {
      await desktopSamplesBtn.click();
      await page.getByRole("menuitem", { name: /Software Engineer/i }).click();
    } else {
      await page.getByRole("button", { name: /Buka menu editor/i }).click();
      await page.getByRole("button", { name: /Software Engineer/i }).click();
    }

    const previewDialog = page.getByRole("dialog", { name: /Pratinjau contoh CV/i });
    await expect(previewDialog).toBeVisible();

    // Verify SamplePreviewModal Fit-to-Width stage has ZERO horizontal overflow (no 1px scrollbar)
    const modalHorizontalOverflow = await previewDialog.evaluate((el) => {
      const stage = el.querySelector(".overflow-auto");
      return stage ? stage.scrollWidth > stage.clientWidth : false;
    });
    expect(modalHorizontalOverflow).toBe(false);

    // Open modal zoom preset menu and verify Escape closes ONLY the popover (keeps modal open)
    await previewDialog.getByTestId("sample-zoom-percent-button").click();
    await expect(previewDialog.getByRole("menu", { name: /Pilih tingkat zoom/i })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(previewDialog.getByRole("menu", { name: /Pilih tingkat zoom/i })).toBeHidden();
    await expect(previewDialog).toBeVisible();

    // Confirm "Jadikan Draf Baru"
    await previewDialog.getByRole("button", { name: /Jadikan Draf/i }).click();
    await expect(previewDialog).toBeHidden();
    await expect(page.getByLabel("Nama Lengkap")).toHaveValue("Raka Pratama");

    // Expand live document to 2 physical A4 pages by adding 4 experience entries
    const expSection = page.getByRole("region", { name: "Pengalaman Kerja" });
    const addExpBtn = expSection.getByRole("button", { name: "Tambah", exact: true });
    for (let i = 0; i < 4; i += 1) {
      await addExpBtn.click();
    }
    await expect(page.locator("#aksara-a4-editor-sheet")).toHaveAttribute("data-page-count", "2");
    await expect(page.getByTestId("a4-page-count-badge")).toHaveText("2 Hal. A4");

    // Zoom in and verify pagination stays invariant at 2 pages
    await page.getByRole("button", { name: /Perbesar zoom/i }).click();
    await expect(page.locator("#aksara-a4-editor-sheet")).toHaveAttribute("data-page-count", "2");
    await page.getByRole("button", { name: /^Pas Layar$/i }).click();

    // Destructive "Kosongkan Lembar Ini" is guarded by ConfirmDialog
    const desktopDraftsBtn = page.getByRole("button", { name: /Draf \(/i });
    if (await desktopDraftsBtn.isVisible()) {
      await desktopDraftsBtn.click();
      await page.getByRole("menuitem", { name: /Kosongkan Lembar Ini/i }).click();
    } else {
      await page.getByRole("button", { name: /Buka menu editor/i }).click();
      await page.getByRole("button", { name: /^Kosongkan$/i }).click();
    }
    const confirmDialog = page.getByRole("alertdialog");
    await expect(confirmDialog).toBeVisible();
    await confirmDialog.getByRole("button", { name: /Ya, Kosongkan/i }).click();
    await expect(page.getByLabel("Nama Lengkap")).toHaveValue("");

    // Exporting DOCX with empty full name shows floating error toast and focuses Nama Lengkap
    const desktopDocxBtn = page.getByRole("button", { name: /Unduh DOCX/i });
    if (await desktopDocxBtn.isVisible()) {
      await desktopDocxBtn.click();
    } else {
      await page.getByRole("button", { name: /^Unduh$/i }).click();
      await page.getByRole("menuitem", { name: /Unduh DOCX/i }).click();
    }
    await expect(
      page.getByRole("alert").filter({ hasText: /Isi nama lengkap Anda/i })
    ).toBeVisible();
  });

  test("reorders sections with 1:1 editor/print parity and supports undo/redo cleanly", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/");

    // Load Software Engineer sample so all 7 sections contain populated data for print mirror checks
    const desktopSamplesBtn = page.getByRole("button", { name: /Muat Contoh/i });
    if (await desktopSamplesBtn.isVisible()) {
      await desktopSamplesBtn.click();
      await page.getByRole("menuitem", { name: /Software Engineer/i }).click();
    } else {
      await page.getByRole("button", { name: /Buka menu editor/i }).click();
      await page.getByRole("button", { name: /Software Engineer/i }).click();
    }
    const previewDialog = page.getByRole("dialog", { name: /Pratinjau contoh CV/i });
    await previewDialog.getByRole("button", { name: /Jadikan Draf/i }).click();
    await expect(previewDialog).toBeHidden();

    const getEditorSectionOrder = () =>
      page
        .locator("#aksara-a4-editor-sheet section[data-section-key]")
        .evaluateAll((els) => els.map((el) => el.getAttribute("data-section-key")));

    const getPrintSectionOrder = () =>
      page
        .locator("#aksara-a4-print-sheet section[data-section-key]")
        .evaluateAll((els) => els.map((el) => el.getAttribute("data-section-key")));

    expect((await getEditorSectionOrder()).slice(0, 4)).toEqual([
      "summary",
      "experiences",
      "projects",
      "educations",
    ]);

    // Move Pendidikan up once (above Proyek) via desktop Seksi dropdown or mobile drawer
    const desktopSectionsBtn = page.getByRole("button", { name: /Seksi \(/i });
    const isDesktop = await desktopSectionsBtn.isVisible();
    if (isDesktop) {
      await desktopSectionsBtn.click();
      await page.getByRole("button", { name: "Naikkan seksi Pendidikan" }).click();
      await page.keyboard.press("Escape");
    } else {
      await page.getByRole("button", { name: /Buka menu editor/i }).click();
      const drawer = page.getByRole("dialog", { name: /Menu editor mobile/i });
      await drawer.getByRole("button", { name: "Naikkan seksi Pendidikan" }).click();
      await drawer.getByRole("button", { name: /Tutup menu editor/i }).click();
    }

    expect((await getEditorSectionOrder()).slice(0, 4)).toEqual([
      "summary",
      "experiences",
      "educations",
      "projects",
    ]);
    expect((await getPrintSectionOrder()).slice(0, 4)).toEqual([
      "summary",
      "experiences",
      "educations",
      "projects",
    ]);

    // Edit full name and undo/redo via keyboard or mobile drawer controls
    const nameInput = page.getByLabel("Nama Lengkap");
    await nameInput.fill("Budi Santoso");
    await expect(nameInput).toHaveValue("Budi Santoso");

    if (isDesktop) {
      await page.keyboard.press("Control+z");
    } else {
      await page.getByRole("button", { name: /Buka menu editor/i }).click();
      const drawer = page.getByRole("dialog", { name: /Menu editor mobile/i });
      await drawer.getByRole("button", { name: "Urungkan perubahan" }).click();
      await drawer.getByRole("button", { name: /Tutup menu editor/i }).click();
    }
    await expect(nameInput).toHaveValue("Raka Pratama");

    // Undo section reorder as well and verify default order is restored
    if (isDesktop) {
      await page.getByRole("button", { name: /Urungkan perubahan \(Ctrl\+Z\)/i }).click();
    } else {
      await page.getByRole("button", { name: /Buka menu editor/i }).click();
      const drawer = page.getByRole("dialog", { name: /Menu editor mobile/i });
      await drawer.getByRole("button", { name: "Urungkan perubahan" }).click();
      await drawer.getByRole("button", { name: /Tutup menu editor/i }).click();
    }
    expect((await getEditorSectionOrder()).slice(0, 4)).toEqual([
      "summary",
      "experiences",
      "projects",
      "educations",
    ]);

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(hasOverflow).toBe(false);
    expect(consoleErrors).toEqual([]);
  });
});
