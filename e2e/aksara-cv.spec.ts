import { expect, test } from "@playwright/test";

test.describe("AksaraCV Pure Harvard Single-Document Editor E2E", () => {
  test("root editor loads cleanly with zero console errors, zero overflow, no multi-draft chrome, and legacy routes redirect to /", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "id");
    await expect(page.getByRole("region", { name: "Work Experience" })).toBeVisible();
    await expect(page.getByLabel("Judul dokumen draf CV")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Draf \(/i })).toHaveCount(0);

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

  test("edits Harvard CV inline, persists across reload on 127.0.0.1, scores ATS with dialog focus trap, prompts filename for DOCX export, and prints A4", async ({
    page,
  }) => {
    await page.goto("/");

    const editorSheet = page.locator("#aksara-a4-editor-sheet");
    await expect(editorSheet).toBeVisible();
    await expect(page.getByTestId("a4-page-count-badge")).toHaveText("1 Hal. A4");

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

    // Verify direct PDF export opens filename dialog, calls POST /api/export/pdf, and returns HTTP 200 application/pdf
    const desktopPdfBtn = page.getByRole("button", { name: /Unduh PDF/i });
    if (await desktopPdfBtn.isVisible()) {
      await desktopPdfBtn.click();
    } else {
      await page.getByRole("button", { name: /^Unduh$/i }).click();
      await page.getByRole("menuitem", { name: /Unduh PDF/i }).click();
    }

    const pdfFilenameDialog = page.getByRole("dialog", { name: /Unduh Dokumen PDF/i });
    await expect(pdfFilenameDialog).toBeVisible();
    const pdfFilenameInput = pdfFilenameDialog.getByRole("textbox", { name: "Nama File" });
    await expect(pdfFilenameInput).toHaveValue("Anisa-Kartika-CV");
    await pdfFilenameInput.fill("CV Anisa Direct 2026");

    const pdfResponsePromise = page.waitForResponse(
      (res) => res.url().includes("/api/export/pdf") && res.request().method() === "POST"
    );
    await pdfFilenameDialog.getByRole("button", { name: /Unduh PDF/i }).click();
    const pdfResponse = await pdfResponsePromise;
    expect(pdfResponse.status()).toBe(200);
    expect(pdfResponse.headers()["content-type"]).toContain("application/pdf");
    await expect(pdfFilenameDialog).toBeHidden();

    // Verify DOCX export opens filename dialog, accepts custom filename, and returns HTTP 200 OOXML
    const desktopDocxBtn = page.getByRole("button", { name: /Unduh DOCX/i });
    if (await desktopDocxBtn.isVisible()) {
      await desktopDocxBtn.click();
    } else {
      await page.getByRole("button", { name: /^Unduh$/i }).click();
      await page.getByRole("menuitem", { name: /Unduh DOCX/i }).click();
    }

    const filenameDialog = page.getByRole("dialog", { name: /Unduh Dokumen DOCX/i });
    await expect(filenameDialog).toBeVisible();
    const filenameInput = filenameDialog.getByRole("textbox", { name: "Nama File" });
    await expect(filenameInput).toHaveValue("Anisa-Kartika-CV");
    await filenameInput.fill("CV Anisa 2026");

    const docxResponsePromise = page.waitForResponse(
      (res) => res.url().includes("/api/export/docx") && res.request().method() === "POST"
    );
    await filenameDialog.getByRole("button", { name: /Unduh DOCX/i }).click();
    const docxResponse = await docxResponsePromise;
    expect(docxResponse.status()).toBe(200);
    expect(docxResponse.headers()["content-type"]).toContain(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    );
    await expect(filenameDialog).toBeHidden();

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

    // Applying sample on a fresh blank sheet applies directly without overwrite dialog
    await previewDialog.getByRole("button", { name: /Gunakan Contoh/i }).click();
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

    // Zoom in via Tier 2 dropdown (desktop) or MobileNavDrawer (mobile) and verify pagination stays invariant at 2 pages
    const desktopZoomBtn = page.getByTestId("zoom-percent-button");
    if (await desktopZoomBtn.isVisible()) {
      await desktopZoomBtn.click();
      const zoomMenu = page.getByRole("menu", { name: /Pilih tingkat zoom/i });
      await zoomMenu.getByRole("button", { name: /Perbesar zoom/i }).click();
      await expect(page.locator("#aksara-a4-editor-sheet")).toHaveAttribute("data-page-count", "2");
      await zoomMenu.getByRole("menuitem", { name: /Pas Layar/i }).click();
    } else {
      await page.getByRole("button", { name: /Buka menu editor/i }).click();
      const drawer = page.getByRole("dialog", { name: /Menu editor mobile/i });
      await drawer.getByRole("button", { name: /Perbesar zoom/i }).click();
      await expect(page.locator("#aksara-a4-editor-sheet")).toHaveAttribute("data-page-count", "2");
      await drawer.getByRole("button", { name: /^Pas Layar$/i }).click();
      await drawer.getByRole("button", { name: /Tutup menu editor/i }).click();
    }

    // Destructive "Kosongkan Lembar Ini" via File menu / mobile drawer is guarded by ConfirmDialog
    const desktopFileBtn = page.getByRole("button", { name: /^File$/i });
    if (await desktopFileBtn.isVisible()) {
      await desktopFileBtn.click();
      await page.getByRole("menuitem", { name: /Kosongkan Lembar Ini/i }).click();
    } else {
      await page.getByRole("button", { name: /Buka menu editor/i }).click();
      await page.getByRole("button", { name: /Kosongkan Lembar/i }).click();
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

  test("reorders sections with 1:1 editor/print parity, guards sample overwrite, and supports undo/redo cleanly", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/");

    // Load Software Engineer sample on blank sheet so all 7 sections contain populated data
    const desktopSamplesBtn = page.getByRole("button", { name: /Muat Contoh/i });
    const isDesktop = await desktopSamplesBtn.isVisible();
    if (isDesktop) {
      await desktopSamplesBtn.click();
      await page.getByRole("menuitem", { name: /Software Engineer/i }).click();
    } else {
      await page.getByRole("button", { name: /Buka menu editor/i }).click();
      await page.getByRole("button", { name: /Software Engineer/i }).click();
    }
    const previewDialog = page.getByRole("dialog", { name: /Pratinjau contoh CV/i });
    await previewDialog.getByRole("button", { name: /Gunakan Contoh/i }).click();
    await expect(previewDialog).toBeHidden();
    await expect(page.getByLabel("Nama Lengkap")).toHaveValue("Raka Pratama");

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
    if (isDesktop) {
      await page.getByRole("button", { name: /Seksi \(/i }).click();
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

    // Overwriting a populated sheet with another sample triggers ConfirmDialog & is undoable
    if (isDesktop) {
      await desktopSamplesBtn.click();
      await page.getByRole("menuitem", { name: /Admin Operasional/i }).click();
    } else {
      await page.getByRole("button", { name: /Buka menu editor/i }).click();
      await page.getByRole("button", { name: /Admin Operasional/i }).click();
    }
    await page
      .getByRole("dialog", { name: /Pratinjau contoh CV/i })
      .getByRole("button", { name: /Gunakan Contoh/i })
      .click();
    const overwriteConfirm = page.getByRole("alertdialog");
    await expect(overwriteConfirm).toBeVisible();
    await overwriteConfirm.getByRole("button", { name: /Ya, Gunakan Contoh/i }).click();
    await expect(nameInput).toHaveValue("Bagas Wicaksono");

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(hasOverflow).toBe(false);
    expect(consoleErrors).toEqual([]);
  });

  test("minimizes and restores Tier 1 navbar on desktop like Google Docs with persistence while keeping mobile navbar intact", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/");

    const header = page.locator("header").first();
    const tier1 = page.locator("#aksara-header-tier-1");
    const minimizeBtn = page.getByRole("button", { name: /Sembunyikan baris navigasi atas/i });
    const isDesktop = await minimizeBtn.isVisible();

    if (isDesktop) {
      const expandedBox = await header.boundingBox();
      expect(expandedBox).not.toBeNull();
      await expect(tier1).toBeVisible();

      // Minimize Tier 1 via Google Docs chevron on Tier 2
      await minimizeBtn.click();
      await expect(tier1).toBeHidden();
      await expect(header).toHaveAttribute("data-header-minimized", "true");

      // Wait for CSS transition to complete and verify header height shrunk substantially
      await page.waitForTimeout(260);
      const minimizedBox = await header.boundingBox();
      expect(minimizedBox).not.toBeNull();
      expect(expandedBox!.height - minimizedBox!.height).toBeGreaterThanOrEqual(40);

      // File menu still provides direct access to Unduh PDF & Unduh DOCX while minimized
      await page.getByRole("button", { name: /^File$/i }).click();
      await expect(page.getByRole("menuitem", { name: /^Unduh PDF$/i })).toBeVisible();
      await expect(page.getByRole("menuitem", { name: /^Unduh DOCX$/i })).toBeVisible();
      await page.keyboard.press("Escape");

      // Minimized preference persists across reload
      await page.reload();
      await expect(header).toHaveAttribute("data-header-minimized", "true");
      await expect(tier1).toBeHidden();

      // Ctrl+Shift+F restores Tier 1 navbar cleanly
      await page.keyboard.press("Control+Shift+f");
      await expect(header).toHaveAttribute("data-header-minimized", "false");
      await expect(tier1).toBeVisible();
    } else {
      // Mobile single-row 56px navbar remains visible and desktop minimize toggle stays hidden
      await expect(tier1).toBeVisible();
      const mobileBox = await header.boundingBox();
      expect(mobileBox).not.toBeNull();
      expect(mobileBox!.height).toBeLessThanOrEqual(64);
    }

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(hasOverflow).toBe(false);
    expect(consoleErrors).toEqual([]);
  });

  test("navigates via bottom-right Wawancara AI FAB to distraction-free /wawancara, interviews step-by-step, applies non-destructive patch with Undo", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    const ttsRequests: string[] = [];

    // Minimal valid 24kHz mono 16-bit PCM WAV (50ms silence) so Chromium <audio> plays and fires onended cleanly
    const sampleCount = 1200;
    const pcmBytes = sampleCount * 2;
    const silentWav = Buffer.alloc(44 + pcmBytes);
    silentWav.write("RIFF", 0);
    silentWav.writeUInt32LE(36 + pcmBytes, 4);
    silentWav.write("WAVE", 8);
    silentWav.write("fmt ", 12);
    silentWav.writeUInt32LE(16, 16);
    silentWav.writeUInt16LE(1, 20);
    silentWav.writeUInt16LE(1, 22);
    silentWav.writeUInt32LE(24000, 24);
    silentWav.writeUInt32LE(48000, 28);
    silentWav.writeUInt16LE(2, 32);
    silentWav.writeUInt16LE(16, 34);
    silentWav.write("data", 36);
    silentWav.writeUInt32LE(pcmBytes, 40);

    await page.route("**/api/ai/tts", async (route) => {
      const reqBody = route.request().postDataJSON() as { text?: string };
      ttsRequests.push(reqBody.text ?? "");
      await route.fulfill({
        status: 200,
        contentType: "audio/wav",
        body: silentWav,
      });
    });

    await page.route("**/api/ai/interview", async (route) => {
      const reqBody = route.request().postDataJSON() as { action?: string };

      if (reqBody.action === "finalize") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            summaryMessage: "Profil CV Anda sudah tersusun rapi dari hasil wawancara.",
            highlights: ["Identitas: Citra Anggraini", "Keahlian inti: TypeScript, Next.js"],
            patch: {
              fullName: "Citra Anggraini",
              headline: "Frontend Engineer · Next.js & TypeScript",
              skills: ["TypeScript", "Next.js", "Playwright"],
            },
          }),
        });
        return;
      }

      if (reqBody.action === "start") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            bubbles: [
              "Halo! Aku konsultan karier AksaraCV yang siap bantu nyusun CV-mu.",
              "Biar lebih akrab, nama lengkap kamu siapa?",
            ],
            reply:
              "Halo! Aku konsultan karier AksaraCV yang siap bantu nyusun CV-mu.\n\nBiar lebih akrab, nama lengkap kamu siapa?",
            intent: "rapport",
            stage: "profile",
            stageIndex: 1,
            stageLabel: "Profil & Target Peran",
            readyToFinalize: false,
          }),
        });
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          bubbles: [
            "Salam kenal, Citra! Frontend Engineer itu bidang yang seru banget.",
            "Keahlian teknis utama apa yang paling kamu kuasai saat ini?",
          ],
          reply:
            "Salam kenal, Citra! Frontend Engineer itu bidang yang seru banget.\n\nKeahlian teknis utama apa yang paling kamu kuasai saat ini?",
          intent: "probe_deeper",
          stage: "skills_certs",
          stageIndex: 6,
          stageLabel: "Keahlian & Sertifikasi",
          readyToFinalize: true,
        }),
      });
    });

    await page.goto("/");

    // Bottom-right Wawancara AI FAB starts compact (44px circle) and smoothly expands on hover
    const fab = page.getByRole("link", { name: /Mulai Wawancara AI/i });
    await expect(fab).toBeVisible();
    const restBox = await fab.boundingBox();
    expect(restBox).not.toBeNull();
    expect(Math.round(restBox!.width)).toBeLessThanOrEqual(48);
    expect(Math.round(restBox!.height)).toBe(44);

    if (page.viewportSize()!.width >= 768) {
      await fab.hover();
      await page.waitForTimeout(350);
      const hoverBox = await fab.boundingBox();
      expect(hoverBox).not.toBeNull();
      expect(hoverBox!.width).toBeGreaterThan(120);
    }
    await fab.click();

    await expect(page).toHaveURL(/\/wawancara$/, { timeout: 15_000 });
    await expect(page.getByRole("link", { name: /Kembali/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Unduh PDF/i })).toBeHidden();
    await expect(page.getByText(/Biar lebih akrab, nama lengkap kamu siapa/i)).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByTestId("assistant-bubble")).toHaveCount(2);
    // Unmuted default: unified single-request TTS called once for the whole multi-bubble turn
    expect(ttsRequests).toHaveLength(1);

    const muteBtn = page.getByTestId("interview-tts-mute-button");
    await expect(muteBtn).toHaveAttribute("aria-pressed", "false");
    if (page.viewportSize()!.width < 640) {
      const muteBox = await muteBtn.boundingBox();
      expect(muteBox).not.toBeNull();
      expect(Math.round(muteBox!.width)).toBeGreaterThanOrEqual(44);
      expect(Math.round(muteBox!.height)).toBeGreaterThanOrEqual(44);
    }

    const replyBox = page.getByLabel("Balas pertanyaan wawancara AI");
    await expect(replyBox).toBeFocused();
    // Single-line composer must not spawn a vertical scrollbar (border-box scrollHeight parity)
    const composerOverflow = await replyBox.evaluate((el) => ({
      overflowY: window.getComputedStyle(el).overflowY,
      hasVerticalOverflow: el.scrollHeight > el.clientHeight,
    }));
    expect(composerOverflow.overflowY).toBe("hidden");
    expect(composerOverflow.hasVerticalOverflow).toBe(false);

    // Enable hard-disconnect mute before Turn 2: subsequent turn must fire ZERO /api/ai/tts requests
    await muteBtn.click();
    await expect(muteBtn).toHaveAttribute("aria-pressed", "true");

    await replyBox.fill("Saya Citra Anggraini, melamar Frontend Engineer.");
    await page.getByRole("button", { name: "Kirim jawaban" }).click();

    await expect(
      page.getByText(/Keahlian teknis utama apa yang paling kamu kuasai/i)
    ).toBeVisible();
    await expect(page.getByTestId("assistant-bubble")).toHaveCount(4);
    await expect(page.getByRole("button", { name: /^Lanjut topik lain$/i })).toBeVisible();
    await expect(page.getByTestId("interview-stage-indicator")).toContainText("Tahap 6/6");
    await expect(replyBox).toBeFocused();
    expect(ttsRequests).toHaveLength(1);

    // Finalize and apply to CV (finalize card displays ATS score preview and fires zero TTS requests)
    await page.getByRole("button", { name: /Selesai & Susun CV/i }).click();
    await expect(page.getByRole("heading", { name: /Draf CV Siap Diterapkan/i })).toBeVisible();
    await expect(page.getByTestId("interview-ats-preview")).toBeVisible();
    await expect(page.getByTestId("interview-ats-score-badge")).toContainText("/100");
    expect(ttsRequests).toHaveLength(1);
    await page.getByRole("button", { name: /Terapkan ke Lembar CV/i }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByLabel("Nama Lengkap")).toHaveValue("Citra Anggraini");

    // Undo reverts the AI interview application in 1 step
    const desktopUndo = page.getByRole("button", { name: /Urungkan perubahan \(Ctrl\+Z\)/i });
    if (await desktopUndo.isVisible()) {
      await desktopUndo.click();
    } else {
      await page.getByRole("button", { name: /Buka menu editor/i }).click();
      const drawer = page.getByRole("dialog", { name: /Menu editor mobile/i });
      await drawer.getByRole("button", { name: "Urungkan perubahan" }).click();
      await drawer.getByRole("button", { name: /Tutup menu editor/i }).click();
    }
    await expect(page.getByLabel("Nama Lengkap")).toHaveValue("");

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(hasOverflow).toBe(false);
    expect(consoleErrors).toEqual([]);
  });

  test("imports a PDF CV via CvImportModal with ATS score preview, auto-detected locale, and 1-step Undo", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.route("**/api/ai/import-cv", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          fileType: "pdf",
          detectedLocale: "en",
          warnings: [],
          document: {
            id: "aksara-cv-document",
            draftTitle: "CV Harvard",
            updatedAt: new Date().toISOString(),
            templateId: "harvard",
            cvLocale: "en",
            hiddenSections: ["projects", "organizations", "certifications"],
            fullName: "Bagas Mahendra",
            headline: "Platform Engineer · Kubernetes & Go",
            contact: {
              email: "bagas@example.com",
              phone: "+62 812-9000-1111",
              location: "Jakarta, Indonesia",
              linkedin: "https://linkedin.com/in/bagasmahendra",
              portfolio: "",
            },
            summary:
              "Platform Engineer with 4 years of experience operating Kubernetes clusters and Go services at 99.95% SLA.",
            experiences: [
              {
                id: "exp-1",
                company: "PT Awan Cepat",
                role: "Platform Engineer",
                location: "Jakarta",
                period: "2022 - Present",
                highlights: [
                  "Engineered CI/CD pipelines across 25 microservices reducing deploy lead time by 60%.",
                ],
              },
            ],
            projects: [],
            educations: [
              {
                id: "edu-1",
                institution: "Universitas Gadjah Mada",
                degree: "B.Sc.",
                fieldOfStudy: "Computer Science",
                location: "Yogyakarta",
                period: "2018 - 2022",
                gpa: "3.80/4.00",
                highlights: [],
              },
            ],
            organizations: [],
            skills: ["Kubernetes", "Go", "Docker", "Terraform"],
            certifications: [],
          },
        }),
      });
    });

    await page.goto("/");

    const desktopImportBtn = page.getByTestId("toolbar-import-cv-button");
    if (await desktopImportBtn.isVisible()) {
      await desktopImportBtn.click();
    } else {
      await page.getByRole("button", { name: /Buka menu editor/i }).click();
      const drawer = page.getByRole("dialog", { name: /Menu editor mobile/i });
      await drawer.getByRole("button", { name: /Impor CV \(PDF \/ DOCX\)/i }).click();
    }

    const modal = page.getByRole("dialog", { name: /Impor CV \(PDF \/ DOCX\)/i });
    await expect(modal).toBeVisible();

    await modal.getByTestId("cv-import-file-input").setInputFiles({
      name: "Bagas-Mahendra-CV.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4\n%%EOF"),
    });

    await expect(modal.getByTestId("import-ats-preview")).toBeVisible();
    await expect(modal.getByTestId("import-ats-score-badge")).toContainText("/100");
    await expect(modal.getByTestId("import-detected-locale")).toHaveText("English");

    await modal.getByRole("button", { name: /Terapkan ke Lembar CV/i }).click();
    await expect(modal).toBeHidden();
    await expect(page.getByLabel("Nama Lengkap")).toHaveValue("Bagas Mahendra");

    // Undo restores blank sheet in 1 step
    const desktopUndo = page.getByRole("button", { name: /Urungkan perubahan \(Ctrl\+Z\)/i });
    if (await desktopUndo.isVisible()) {
      await desktopUndo.click();
    } else {
      await page.getByRole("button", { name: /Buka menu editor/i }).click();
      const drawer = page.getByRole("dialog", { name: /Menu editor mobile/i });
      await drawer.getByRole("button", { name: "Urungkan perubahan" }).click();
      await drawer.getByRole("button", { name: /Tutup menu editor/i }).click();
    }
    await expect(page.getByLabel("Nama Lengkap")).toHaveValue("");

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(hasOverflow).toBe(false);
    expect(consoleErrors).toEqual([]);
  });

  test("translates CV cross-language via smart EN|ID dialog with direct apply and 1-step Undo toast", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.route("**/api/ai/translate", async (route) => {
      const reqBody = route.request().postDataJSON() as {
        document: Record<string, unknown>;
        targetLocale: "id" | "en";
      };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          targetLocale: reqBody.targetLocale,
          document: {
            ...reqBody.document,
            cvLocale: reqBody.targetLocale,
            headline: "Insinyur Perangkat Lunak · React & TypeScript",
            summary:
              "Insinyur perangkat lunak berpengalaman membangun aplikasi web skala produksi.",
          },
        }),
      });
    });

    await page.goto("/");

    // Fill minimal CV prose on default English sheet
    await page.getByLabel("Nama Lengkap").fill("Dimas Pratama");
    await page
      .getByLabel("Headline atau Jabatan Target")
      .fill("Software Engineer · React & TypeScript");

    // Click ID on desktop toolbar or mobile drawer -> triggers smart TranslateCvDialog
    const desktopIdBtn = page
      .getByRole("group", { name: "Bahasa Header CV" })
      .getByRole("button", { name: /^ID$/i });
    if (await desktopIdBtn.isVisible()) {
      await desktopIdBtn.click();
    } else {
      await page.getByRole("button", { name: /Buka menu editor/i }).click();
      const drawer = page.getByRole("dialog", { name: /Menu editor mobile/i });
      await drawer.getByRole("button", { name: /^ID$/i }).click();
    }

    const dialog = page.getByRole("dialog", { name: /Ubah Bahasa CV ke Bahasa Indonesia/i });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: /Terjemahkan Seluruh CV \(AI\)/i }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByLabel("Headline atau Jabatan Target")).toHaveValue(
      "Insinyur Perangkat Lunak · React & TypeScript"
    );
    await expect(page.getByRole("region", { name: "Pengalaman Kerja" })).toBeVisible();

    // Success toast inline Urungkan restores English prose & locale in 1 step
    const statusToast = page.getByRole("status");
    await expect(statusToast).toContainText(/CV berhasil diterjemahkan ke Bahasa Indonesia/i);
    await statusToast.getByRole("button", { name: /^Urungkan$/i }).click();

    await expect(page.getByLabel("Headline atau Jabatan Target")).toHaveValue(
      "Software Engineer · React & TypeScript"
    );
    await expect(page.getByRole("region", { name: "Work Experience" })).toBeVisible();

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(hasOverflow).toBe(false);
    expect(consoleErrors).toEqual([]);
  });
});
