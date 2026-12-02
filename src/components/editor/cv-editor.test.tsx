import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SAMPLE_CV_DRAFTS, createEmptyCvDraft } from "@/lib/cv-fixtures";
import { useCvStore } from "@/store/cv-store";
import { CvEditorWorkspace } from "./cv-editor-workspace";
import { DocsHeaderBar } from "./docs-header-bar";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
  }),
}));

describe("CvEditorWorkspace (Google Docs Single-Document Pure Harvard Editor)", () => {
  const originalEnableAi = process.env.NEXT_PUBLIC_ENABLE_AI;

  beforeEach(() => {
    pushMock.mockReset();
    delete process.env.NEXT_PUBLIC_ENABLE_AI;
    window.localStorage.clear();
    window.sessionStorage.clear();
    useCvStore.setState({
      document: structuredClone(SAMPLE_CV_DRAFTS[0]!),
      jobDescription: "",
      history: { past: [], future: [], lastRecordedAt: 0, lastSignature: null },
    });
  });

  afterEach(() => {
    if (originalEnableAi === undefined) {
      delete process.env.NEXT_PUBLIC_ENABLE_AI;
    } else {
      process.env.NEXT_PUBLIC_ENABLE_AI = originalEnableAi;
    }
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("edits Harvard CV fields directly inline on the A4 sheet without multi-draft chrome or title input", () => {
    const { container } = render(<CvEditorWorkspace />);

    // Single-document mode: no draft switcher or editable document title input in header
    expect(screen.queryByLabelText("Judul dokumen draf CV")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Draf \(/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^File$/i })).toBeInTheDocument();

    const nameInput = screen.getByLabelText("Nama Lengkap");
    fireEvent.change(nameInput, { target: { value: "Citra Dewi" } });

    expect(screen.getByDisplayValue("Citra Dewi")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Citra Dewi" })).toBeInTheDocument();

    const enToggle = screen.getByRole("button", { name: /^EN$/i });
    fireEvent.click(enToggle);

    // Populated CV opens smart TranslateCvDialog; choosing header-only switches labels offline
    const localeDialog = screen.getByRole("dialog", { name: /Ubah Bahasa CV ke English/i });
    fireEvent.click(within(localeDialog).getByRole("button", { name: /Ubah Judul Seksi Saja/i }));

    expect(screen.getAllByText("Work Experience").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Projects").length).toBeGreaterThanOrEqual(1);
    expect(container.querySelector("#aksara-a4-editor-sheet")).not.toBeNull();
    expect(container.querySelector("#aksara-a4-print-sheet")).not.toBeNull();
  });

  it("toggles optional sections on and off from the Google Docs toolbar", () => {
    render(<CvEditorWorkspace />);

    expect(screen.getByRole("region", { name: "Proyek" })).toBeInTheDocument();

    const sectionsTrigger = screen.getByRole("button", { name: /Seksi \(7\/7\)/i });
    fireEvent.click(sectionsTrigger);

    const projectCheckbox = screen.getByRole("checkbox", { name: "Proyek" });
    fireEvent.click(projectCheckbox);

    expect(screen.queryByRole("region", { name: "Proyek" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Seksi \(6\/7\)/i })).toBeInTheDocument();
  });

  it("opens the slide-over ATS drawer and matches pasted job description keywords live", () => {
    render(<CvEditorWorkspace />);

    fireEvent.click(screen.getByRole("button", { name: /Skor ATS/i }));

    const jdBox = screen.getByLabelText(/Deskripsi Lowongan Target/i);
    fireEvent.change(jdBox, {
      target: { value: "Dibutuhkan Frontend Engineer menguasai Docker dan Kubernetes" },
    });

    expect(screen.getByText("Docker")).toBeInTheDocument();
    expect(screen.getByText("Kubernetes")).toBeInTheDocument();
  });

  it("hides AI Co-Writer triggers by default while AI is held opt-in", () => {
    render(<CvEditorWorkspace />);
    expect(screen.queryByRole("button", { name: /Bantu AI perbaiki/i })).not.toBeInTheDocument();
  });

  it("rewrites an inline experience bullet via AI Co-Writer when opted-in and avoids BYOK keystroke fetch storms", async () => {
    process.env.NEXT_PUBLIC_ENABLE_AI = "true";
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            source: "fallback",
            suggestions: [
              "Mengoptimalkan pipeline build Next.js sehingga waktu deploy turun 45%.",
              "Mengelola arsitektur komponen React dengan cakupan uji 90%.",
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    render(<CvEditorWorkspace />);

    const aiButtons = screen.getAllByRole("button", { name: /Bantu AI perbaiki/i });
    fireEvent.click(aiButtons[0]!);

    await waitFor(() => {
      expect(
        screen.getByText("Mengoptimalkan pipeline build Next.js sehingga waktu deploy turun 45%.")
      ).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Typing into BYOK password input must NOT fire fetch on every keystroke
    const byokInput = screen.getByLabelText(/Kunci API Gemini/i);
    fireEvent.change(byokInput, { target: { value: "A" } });
    fireEvent.change(byokInput, { target: { value: "AI" } });
    fireEvent.change(byokInput, { target: { value: "AIzaTest" } });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const applyButtons = screen.getAllByRole("button", { name: /Terapkan Poin Ini/i });
    fireEvent.click(applyButtons[0]!);

    expect(
      screen.getByDisplayValue(
        "Mengoptimalkan pipeline build Next.js sehingga waktu deploy turun 45%."
      )
    ).toBeInTheDocument();
  });

  it("adds bullets via Enter key and floating entry controls without rendering in-flow add-bullet buttons", () => {
    render(<CvEditorWorkspace />);

    expect(screen.queryByRole("button", { name: /^Tambah poin$/i })).not.toBeInTheDocument();

    const firstBullet = screen.getByLabelText("Pengalaman 1 poin 1");
    fireEvent.keyDown(firstBullet, { key: "Enter" });

    expect(screen.getByLabelText("Pengalaman 1 poin 4")).toBeInTheDocument();

    const addBulletBtn = screen.getByRole("button", { name: /Tambah poin pada pengalaman 1/i });
    fireEvent.click(addBulletBtn);

    expect(screen.getByLabelText("Pengalaman 1 poin 5")).toBeInTheDocument();
  });

  it("guards applying a sample over a populated sheet with ConfirmDialog (with Undo recovery) and applies directly on a blank sheet", () => {
    render(<CvEditorWorkspace />);

    expect(screen.getByLabelText("Nama Lengkap")).toHaveValue("Raka Pratama");

    // Open Muat Contoh menu and preview Admin Operasional sample
    fireEvent.click(screen.getByRole("button", { name: /Muat Contoh/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Admin Operasional/i }));

    const previewDialog = screen.getByRole("dialog", { name: /Pratinjau contoh CV/i });
    expect(previewDialog).toBeInTheDocument();

    // Closing preview leaves active document untouched
    fireEvent.click(screen.getByRole("button", { name: /Tutup pratinjau contoh/i }));
    expect(screen.queryByRole("dialog", { name: /Pratinjau contoh CV/i })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Nama Lengkap")).toHaveValue("Raka Pratama");

    // Confirming "Gunakan Contoh Ini" over populated CV opens overwrite ConfirmDialog
    fireEvent.click(screen.getByRole("button", { name: /Muat Contoh/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Admin Operasional/i }));
    fireEvent.click(screen.getByRole("button", { name: /Gunakan Contoh/i }));

    const confirmDialog = screen.getByRole("alertdialog");
    expect(confirmDialog).toBeInTheDocument();
    expect(confirmDialog).toHaveTextContent(/Gunakan contoh/i);

    // Canceling keeps Raka Pratama intact
    fireEvent.click(within(confirmDialog).getByRole("button", { name: /Batal/i }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Nama Lengkap")).toHaveValue("Raka Pratama");

    // Re-confirm replaces sheet with Admin Operasional sample, and Undo restores Raka Pratama
    fireEvent.click(screen.getByRole("button", { name: /Muat Contoh/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Admin Operasional/i }));
    fireEvent.click(screen.getByRole("button", { name: /Gunakan Contoh/i }));
    fireEvent.click(screen.getByRole("button", { name: /Ya, Gunakan Contoh/i }));

    expect(screen.getByLabelText("Nama Lengkap")).toHaveValue(SAMPLE_CV_DRAFTS[2]!.fullName);

    fireEvent.click(screen.getByRole("button", { name: /Urungkan perubahan \(Ctrl\+Z\)/i }));
    expect(screen.getByLabelText("Nama Lengkap")).toHaveValue("Raka Pratama");

    // On a blank sheet, applying a sample skips ConfirmDialog and loads directly
    act(() => {
      useCvStore.setState({
        document: createEmptyCvDraft(),
        history: { past: [], future: [], lastRecordedAt: 0, lastSignature: null },
      });
    });
    fireEvent.click(screen.getByRole("button", { name: /Muat Contoh/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Software Engineer/i }));
    fireEvent.click(screen.getByRole("button", { name: /Gunakan Contoh/i }));

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Nama Lengkap")).toHaveValue("Raka Pratama");
  });

  it("prompts for custom filename on direct PDF, DOCX, and JSON exports while guarding empty-name exports", async () => {
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});

    const createObjectUrlMock = vi.fn(() => "blob:http://localhost/export-1");
    const revokeObjectUrlMock = vi.fn();
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: createObjectUrlMock,
      revokeObjectURL: revokeObjectUrlMock,
    });
    const downloadedNames: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement
    ) {
      downloadedNames.push(this.download);
    });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation((url: string) => {
        if (url === "/api/export/pdf") {
          return Promise.resolve(
            new Response(new Uint8Array([37, 80, 68, 70, 45]), {
              status: 200,
              headers: {
                "Content-Type": "application/pdf",
                "Content-Disposition": 'attachment; filename="Raka-Pratama-Harvard-CV.pdf"',
              },
            })
          );
        }
        return Promise.resolve(
          new Response(new Uint8Array([80, 75, 3, 4]), {
            status: 200,
            headers: { "Content-Disposition": 'attachment; filename="Raka-Pratama-CV.docx"' },
          })
        );
      })
    );

    render(<CvEditorWorkspace />);

    // 1. Direct PDF export via /api/export/pdf (must NOT call window.print!)
    fireEvent.click(screen.getByRole("button", { name: /Unduh PDF/i }));
    const pdfDialog = screen.getByRole("dialog", { name: /Unduh Dokumen PDF/i });
    const filenameInput = within(pdfDialog).getByLabelText("Nama File");
    expect(filenameInput).toHaveValue("Raka-Pratama-CV");

    // Ctrl+Z inside ExportFilenameDialog must NOT undo the underlying CV
    fireEvent.change(filenameInput, { target: { value: "CV Raka Frontend 2026" } });
    fireEvent.keyDown(filenameInput, { key: "z", ctrlKey: true });
    expect(screen.getByLabelText("Nama Lengkap")).toHaveValue("Raka Pratama");

    fireEvent.click(within(pdfDialog).getByRole("button", { name: /Unduh PDF/i }));
    await waitFor(() => {
      expect(downloadedNames).toContain("CV-Raka-Frontend-2026.pdf");
    });
    expect(printSpy).not.toHaveBeenCalled();

    // 2. JSON export via File menu -> custom filename downloaded
    fireEvent.click(screen.getByRole("button", { name: /^File$/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Ekspor Cadangan JSON/i }));
    const jsonDialog = screen.getByRole("dialog", { name: /Simpan Cadangan JSON/i });
    const jsonInput = within(jsonDialog).getByLabelText("Nama File");
    expect(jsonInput).toHaveValue("Raka-Pratama-CV");
    fireEvent.change(jsonInput, { target: { value: "Backup CV Raka" } });
    fireEvent.click(within(jsonDialog).getByRole("button", { name: /Simpan JSON/i }));
    expect(downloadedNames).toContain("Backup-CV-Raka.json");

    // 3. DOCX export -> custom filename downloaded via /api/export/docx
    fireEvent.click(screen.getByRole("button", { name: /Unduh DOCX/i }));
    const docxDialog = screen.getByRole("dialog", { name: /Unduh Dokumen DOCX/i });
    const docxInput = within(docxDialog).getByLabelText("Nama File");
    expect(docxInput).toHaveValue("Raka-Pratama-CV");
    fireEvent.change(docxInput, { target: { value: "Lamaran Raka Fullstack" } });
    fireEvent.click(within(docxDialog).getByRole("button", { name: /Unduh DOCX/i }));

    await waitFor(() => {
      expect(downloadedNames).toContain("Lamaran-Raka-Fullstack.docx");
    });

    // 4. Empty fullName blocks PDF and DOCX before opening filename dialog, shows toast & focuses Nama Lengkap
    const nameInput = screen.getByLabelText("Nama Lengkap");
    fireEvent.change(nameInput, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: /Unduh PDF/i }));

    expect(screen.queryByRole("dialog", { name: /Unduh Dokumen PDF/i })).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(/Isi nama lengkap Anda/i);
    expect(document.activeElement).toBe(nameInput);

    fireEvent.click(screen.getByRole("button", { name: /Tutup notifikasi error/i }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Unduh DOCX/i }));
    expect(screen.queryByRole("dialog", { name: /Unduh Dokumen DOCX/i })).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(/Isi nama lengkap Anda/i);
  });

  it("controls actual-fit A4 zoom via Tier 2 navbar dropdown, mobile drawer, and shows bottom-right Wawancara AI FAB", () => {
    render(<CvEditorWorkspace />);

    // Bottom-right FAB links directly to distraction-free /wawancara page (collapsed label revealed on hover/focus)
    const fab = screen.getByRole("link", { name: /Mulai Wawancara AI/i });
    expect(fab).toHaveAttribute("href", "/wawancara");
    const fabLabel = screen.getByTestId("interview-fab-label");
    expect(fabLabel).toHaveClass("grid-cols-[0fr]", "opacity-0", "group-hover:grid-cols-[1fr]");

    const viewport = screen.getByTestId("a4-zoom-viewport");
    const zoomBtn = screen.getByTestId("zoom-percent-button");
    expect(zoomBtn).toHaveTextContent("100%");
    expect(viewport).toHaveAttribute("data-zoom-percent", "100");

    // Open Google Docs-style Tier 2 zoom dropdown
    fireEvent.click(zoomBtn);
    const zoomMenu = screen.getByRole("menu", { name: /Pilih tingkat zoom/i });
    fireEvent.click(within(zoomMenu).getByRole("button", { name: /Perbesar zoom/i }));
    expect(zoomBtn).toHaveTextContent("125%");
    expect(viewport).toHaveAttribute("data-zoom-percent", "125");

    fireEvent.click(within(zoomMenu).getByRole("menuitem", { name: "75%" }));
    expect(zoomBtn).toHaveTextContent("75%");
    expect(viewport).toHaveAttribute("data-zoom-percent", "75");

    fireEvent.click(zoomBtn);
    fireEvent.click(screen.getByRole("menuitem", { name: /Pas Layar/i }));
    expect(zoomBtn).toHaveTextContent("100%");

    // Mobile drawer also exposes accessible zoom controls
    fireEvent.click(screen.getByRole("button", { name: /Buka menu editor/i }));
    const drawer = screen.getByRole("dialog", { name: /Menu editor mobile/i });
    fireEvent.click(within(drawer).getByRole("button", { name: /Perbesar zoom/i }));
    expect(within(drawer).getByTestId("mobile-zoom-percent-label")).toHaveTextContent("125%");
    fireEvent.click(within(drawer).getByRole("button", { name: /^Pas Layar$/i }));
    expect(within(drawer).getByTestId("mobile-zoom-percent-label")).toHaveTextContent("100%");
  });

  it("opens the simplified mobile left drawer without multi-draft controls and exposes compact export menu", () => {
    render(<CvEditorWorkspace />);

    fireEvent.click(screen.getByRole("button", { name: /Buka menu editor/i }));
    const drawer = screen.getByRole("dialog", { name: /Menu editor mobile/i });
    expect(drawer).toBeInTheDocument();
    expect(within(drawer).queryByText(/Draf Tersimpan/i)).not.toBeInTheDocument();
    expect(within(drawer).getByRole("button", { name: /Ekspor JSON/i })).toBeInTheDocument();
    expect(within(drawer).getByRole("button", { name: /Impor JSON/i })).toBeInTheDocument();
    expect(within(drawer).getByRole("button", { name: /Kosongkan Lembar/i })).toBeInTheDocument();

    // Selecting a sample from mobile drawer closes drawer and opens SamplePreviewModal
    fireEvent.click(within(drawer).getByRole("button", { name: /Admin Operasional/i }));
    expect(screen.queryByRole("dialog", { name: /Menu editor mobile/i })).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: /Pratinjau contoh CV/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Tutup pratinjau contoh/i }));

    // Open compact mobile Unduh dropdown and verify PDF/DOCX menu items appear
    fireEvent.click(screen.getByRole("button", { name: /^Unduh$/i }));
    expect(screen.getByRole("menu", { name: /Pilih format unduhan CV/i })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /Unduh PDF/i })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /Unduh DOCX/i })).toBeInTheDocument();
  });

  it("switches samples via mobile dropdown and zooms inside SamplePreviewModal", () => {
    render(<CvEditorWorkspace />);

    fireEvent.click(screen.getByRole("button", { name: /Muat Contoh/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Software Engineer/i }));

    const dialog = screen.getByRole("dialog", { name: /Pratinjau contoh CV/i });
    const modal = within(dialog);

    fireEvent.click(
      modal.getByRole("button", { name: /Pilih contoh CV, saat ini Software Engineer/i })
    );
    fireEvent.click(modal.getByRole("menuitem", { name: /Fresh Graduate Manajemen/i }));
    expect(
      screen.getByRole("dialog", { name: /Pratinjau contoh CV: Fresh Graduate Manajemen/i })
    ).toBeInTheDocument();

    const modalZoomBtn = modal.getByTestId("sample-zoom-percent-button");
    expect(modalZoomBtn).toHaveTextContent("100%");
    fireEvent.click(modal.getByRole("button", { name: /Perbesar zoom/i }));
    expect(modalZoomBtn).toHaveTextContent("125%");

    fireEvent.click(modalZoomBtn);
    expect(modal.getByRole("menu", { name: /Pilih tingkat zoom/i })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(modal.queryByRole("menu", { name: /Pilih tingkat zoom/i })).not.toBeInTheDocument();
    expect(
      screen.getByRole("dialog", { name: /Pratinjau contoh CV: Fresh Graduate Manajemen/i })
    ).toBeInTheDocument();

    const mainZoomBtn = screen.getByTestId("zoom-percent-button");
    expect(mainZoomBtn).toHaveTextContent("100%");
    fireEvent.keyDown(window, { key: "=", ctrlKey: true });
    expect(modalZoomBtn).toHaveTextContent("150%");
    expect(mainZoomBtn).toHaveTextContent("100%");
  });

  it("guards destructive Kosongkan Lembar Ini via File menu with ConfirmDialog and handles empty Certifications add", () => {
    render(<CvEditorWorkspace />);

    fireEvent.click(screen.getByRole("button", { name: /^File$/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Kosongkan Lembar Ini/i }));
    const confirmDialog = screen.getByRole("alertdialog");
    expect(confirmDialog).toBeInTheDocument();

    fireEvent.click(within(confirmDialog).getByRole("button", { name: /Batal/i }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Nama Lengkap")).toHaveValue("Raka Pratama");

    fireEvent.click(screen.getByRole("button", { name: /^File$/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Kosongkan Lembar Ini/i }));
    fireEvent.click(screen.getByRole("button", { name: /Ya, Kosongkan/i }));
    expect(screen.getByLabelText("Nama Lengkap")).toHaveValue("");

    const certSection = screen.getByRole("region", { name: "Sertifikasi & Lisensi" });
    fireEvent.click(within(certSection).getByRole("button", { name: /Tambah/i }));
    expect(screen.getByLabelText("Sertifikasi 2")).toBeInTheDocument();
  });

  it("moves focus inside AtsDrawer and locks body scroll while open", () => {
    render(<CvEditorWorkspace />);
    const trigger = screen.getByRole("button", { name: /Skor ATS/i });
    trigger.focus();
    fireEvent.click(trigger);

    const dialog = screen.getByRole("dialog", { name: /Panel Skor ATS/i });
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(document.body.style.overflow).toBe("hidden");

    fireEvent.click(screen.getByRole("button", { name: /Tutup panel skor ATS/i }));
    expect(document.body.style.overflow).toBe("");
  });

  it("supports undo/redo via toolbar buttons and Ctrl+Z/Ctrl+Shift+Z without leaking into open drawers", () => {
    render(<CvEditorWorkspace />);

    const undoBtn = screen.getByRole("button", { name: /Urungkan perubahan \(Ctrl\+Z\)/i });
    const redoBtn = screen.getByRole("button", { name: /Ulangi perubahan \(Ctrl\+Shift\+Z\)/i });
    expect(undoBtn).toBeDisabled();
    expect(redoBtn).toBeDisabled();

    const nameInput = screen.getByLabelText("Nama Lengkap");
    fireEvent.change(nameInput, { target: { value: "Dewi Lestari" } });
    expect(nameInput).toHaveValue("Dewi Lestari");
    expect(undoBtn).not.toBeDisabled();

    fireEvent.keyDown(nameInput, { key: "z", ctrlKey: true });
    expect(nameInput).toHaveValue("Raka Pratama");
    expect(undoBtn).toBeDisabled();
    expect(redoBtn).not.toBeDisabled();

    fireEvent.keyDown(nameInput, { key: "z", ctrlKey: true, shiftKey: true });
    expect(nameInput).toHaveValue("Dewi Lestari");

    fireEvent.click(screen.getByRole("button", { name: /Skor ATS/i }));
    const jdBox = screen.getByLabelText(/Deskripsi Lowongan Target/i);
    fireEvent.keyDown(jdBox, { key: "z", ctrlKey: true });
    expect(screen.getByLabelText("Nama Lengkap")).toHaveValue("Dewi Lestari");

    fireEvent.click(screen.getByRole("button", { name: /Tutup panel skor ATS/i }));
    fireEvent.click(undoBtn);
    expect(screen.getByLabelText("Nama Lengkap")).toHaveValue("Raka Pratama");

    fireEvent.click(screen.getByRole("button", { name: /^File$/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Kosongkan Lembar Ini/i }));
    fireEvent.click(screen.getByRole("button", { name: /Ya, Kosongkan/i }));
    expect(screen.getByLabelText("Nama Lengkap")).toHaveValue("");

    fireEvent.click(undoBtn);
    expect(screen.getByLabelText("Nama Lengkap")).toHaveValue("Raka Pratama");
  });

  it("reorders CV sections via Seksi menu with 1:1 editor and print-mirror parity and supports reset", () => {
    const { container } = render(<CvEditorWorkspace />);

    const getEditorOrder = () =>
      Array.from(
        container.querySelectorAll("#aksara-a4-editor-sheet section[data-section-key]")
      ).map((el) => el.getAttribute("data-section-key"));

    const getPrintOrder = () =>
      Array.from(
        container.querySelectorAll("#aksara-a4-print-sheet section[data-section-key]")
      ).map((el) => el.getAttribute("data-section-key"));

    expect(getEditorOrder()).toEqual([
      "summary",
      "experiences",
      "projects",
      "educations",
      "organizations",
      "skills",
      "certifications",
    ]);

    fireEvent.click(screen.getByRole("button", { name: /Seksi \(7\/7\)/i }));
    fireEvent.click(screen.getByRole("button", { name: "Naikkan seksi Pendidikan" }));
    fireEvent.click(screen.getByRole("button", { name: "Naikkan seksi Pendidikan" }));

    expect(getEditorOrder().slice(0, 4)).toEqual([
      "summary",
      "educations",
      "experiences",
      "projects",
    ]);
    expect(getPrintOrder().slice(0, 4)).toEqual([
      "summary",
      "educations",
      "experiences",
      "projects",
    ]);

    const resetOrderBtn = screen.getByRole("button", { name: /Reset Urutan Default/i });
    fireEvent.click(resetOrderBtn);
    expect(getEditorOrder().slice(0, 4)).toEqual([
      "summary",
      "experiences",
      "projects",
      "educations",
    ]);
    expect(screen.queryByRole("button", { name: /Reset Urutan Default/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Buka menu editor/i }));
    const drawer = screen.getByRole("dialog", { name: /Menu editor mobile/i });
    fireEvent.click(within(drawer).getByRole("button", { name: "Urungkan perubahan" }));
    expect(getEditorOrder().slice(0, 4)).toEqual([
      "summary",
      "educations",
      "experiences",
      "projects",
    ]);
  });

  it("guards importing valid JSON over a populated sheet with ConfirmDialog and rejects invalid JSON with ErrorToast", async () => {
    const { unmount } = render(<CvEditorWorkspace />);

    // 1. Corrupt JSON shows ErrorToast without ConfirmDialog
    const fileInput1 = screen.getByLabelText("Pilih file cadangan JSON CV") as HTMLInputElement;
    const badFile = new File(["{not-valid-json"], "rusak.json", { type: "application/json" });
    fireEvent.change(fileInput1, { target: { files: [badFile] } });

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/File JSON tidak valid/i);
    });
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    unmount();

    // 2. Valid JSON over populated sheet asks confirmation first, then replaces and supports Undo
    render(<CvEditorWorkspace />);
    const fileInput2 = screen.getByLabelText("Pilih file cadangan JSON CV") as HTMLInputElement;
    const importedDoc = { ...SAMPLE_CV_DRAFTS[1]!, fullName: "Sari Indah" };
    const goodFile = new File([JSON.stringify(importedDoc)], "backup.json", {
      type: "application/json",
    });
    fireEvent.change(fileInput2, { target: { files: [goodFile] } });

    await waitFor(() => {
      const alertText = screen.queryByRole("alert")?.textContent ?? null;
      expect(alertText).toBeNull();
      expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: /Ya, Impor CV/i }));
    expect(screen.getByLabelText("Nama Lengkap")).toHaveValue("Sari Indah");

    fireEvent.click(screen.getByRole("button", { name: /Urungkan perubahan \(Ctrl\+Z\)/i }));
    expect(screen.getByLabelText("Nama Lengkap")).toHaveValue("Raka Pratama");
  });

  it("minimizes and restores the Tier 1 navbar like Google Docs via chevron button and Ctrl+Shift+F, persists preference, and exposes PDF/DOCX in File menu", () => {
    const { container, unmount } = render(<CvEditorWorkspace />);

    const header = container.querySelector("header");
    const tier1 = container.querySelector("#aksara-header-tier-1");
    expect(header).toHaveAttribute("data-header-minimized", "false");
    expect(tier1).toHaveAttribute("data-collapsed", "false");

    const minimizeBtn = screen.getByRole("button", {
      name: /Sembunyikan baris navigasi atas/i,
    });
    expect(minimizeBtn).toHaveAttribute("aria-expanded", "true");
    expect(minimizeBtn).toHaveAttribute("aria-controls", "aksara-header-tier-1");

    // 1. Click chevron to minimize Tier 1 navbar
    fireEvent.click(minimizeBtn);
    expect(header).toHaveAttribute("data-header-minimized", "true");
    expect(tier1).toHaveAttribute("data-collapsed", "true");
    expect(window.localStorage.getItem("aksara-cv:header-minimized")).toBe("1");

    const expandBtn = screen.getByRole("button", {
      name: /Tampilkan baris navigasi atas/i,
    });
    expect(expandBtn).toHaveAttribute("aria-expanded", "false");

    // 2. While minimized, File menu still provides direct access to Unduh PDF & Unduh DOCX
    fireEvent.click(screen.getByRole("button", { name: /^File$/i }));
    expect(screen.getByRole("menuitem", { name: /^Unduh DOCX$/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("menuitem", { name: /^Unduh PDF$/i }));
    const exportDialog = screen.getByRole("dialog", { name: /Unduh Dokumen PDF/i });
    expect(exportDialog).toBeInTheDocument();

    // 3. Ctrl+Shift+F must NOT leak while a modal dialog is open
    fireEvent.keyDown(window, { key: "F", ctrlKey: true, shiftKey: true });
    expect(header).toHaveAttribute("data-header-minimized", "true");
    fireEvent.click(within(exportDialog).getByRole("button", { name: /^Batal$/i }));
    unmount();

    // 4. Remounting restores the minimized preference from localStorage
    const remounted = render(<CvEditorWorkspace />);
    const remountedHeader = remounted.container.querySelector("header");
    expect(remountedHeader).toHaveAttribute("data-header-minimized", "true");

    // 5. Pressing Ctrl+Shift+F on desktop canvas restores Tier 1 navbar cleanly
    fireEvent.keyDown(window, { key: "F", ctrlKey: true, shiftKey: true });
    expect(remountedHeader).toHaveAttribute("data-header-minimized", "false");
    expect(window.localStorage.getItem("aksara-cv:header-minimized")).toBe("0");
  });

  it("imports a PDF/DOCX CV via CvImportModal with client validation, Retry on 503, ATS preview, ConfirmDialog guard, auto-locale switch, and 1-step Undo", async () => {
    const importedDoc = {
      ...structuredClone(SAMPLE_CV_DRAFTS[0]!),
      id: "aksara-cv-document",
      cvLocale: "en" as const,
      fullName: "Dewi Anggraini",
      headline: "Cloud Infrastructure Engineer",
    };

    let attempt = 0;
    const fetchMock = vi.fn(async () => {
      attempt += 1;
      if (attempt === 1) {
        return new Response(
          JSON.stringify({
            error:
              "Layanan Impor CV AI sedang tidak tersedia karena konfigurasi GEMINI_API_KEY server belum aktif.",
          }),
          { status: 503, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(
        JSON.stringify({
          document: importedDoc,
          detectedLocale: "en",
          fileType: "pdf",
          warnings: [],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    // Populate active sheet first so ConfirmDialog overwrite guard is verified
    useCvStore.getState().updateDocument({ fullName: "Nama Lama" }, { immediate: true });
    render(<CvEditorWorkspace />);

    fireEvent.click(screen.getByTestId("toolbar-import-cv-button"));
    const dialog = screen.getByRole("dialog", { name: /Impor CV \(PDF \/ DOCX\)/i });
    expect(dialog).toBeInTheDocument();

    // 1. Unsupported extension rejected immediately client-side without calling API
    const fileInput = within(dialog).getByTestId("cv-import-file-input");
    const badFile = new File(["plain text"], "notes.txt", { type: "text/plain" });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    expect(within(dialog).getByRole("alert")).toHaveTextContent(/Format file tidak didukung/i);
    expect(fetchMock).not.toHaveBeenCalled();

    // 2. Upload valid PDF -> first attempt returns 503 -> Retry succeeds and shows preview + ATS badge
    const validPdf = new File(["%PDF-1.4\n%%EOF"], "Dewi-CV.pdf", { type: "application/pdf" });
    fireEvent.change(fileInput, { target: { files: [validPdf] } });
    await waitFor(() => {
      expect(within(dialog).getByRole("alert")).toHaveTextContent(/GEMINI_API_KEY/i);
    });

    fireEvent.click(within(dialog).getByRole("button", { name: /Coba Lagi/i }));
    await waitFor(() => {
      expect(within(dialog).getByTestId("import-ats-preview")).toBeInTheDocument();
    });
    expect(within(dialog).getByTestId("import-ats-score-badge")).toHaveTextContent(/\/100$/);
    expect(within(dialog).getByTestId("import-detected-locale")).toHaveTextContent("English");

    // 3. Apply triggers ConfirmDialog because active sheet already has content
    fireEvent.click(within(dialog).getByRole("button", { name: /Terapkan ke Lembar CV/i }));
    const confirm = screen.getByRole("alertdialog", {
      name: /Timpa lembar CV dengan file impor/i,
    });
    expect(confirm).toHaveTextContent(/file CV PDF/i);
    fireEvent.click(within(confirm).getByRole("button", { name: /Ya, Impor CV/i }));

    expect(screen.getByLabelText("Nama Lengkap")).toHaveValue("Dewi Anggraini");
    expect(useCvStore.getState().document.cvLocale).toBe("en");

    // 4. Undo restores previous sheet in 1 step
    fireEvent.click(screen.getByRole("button", { name: /Urungkan perubahan \(Ctrl\+Z\)/i }));
    expect(screen.getByLabelText("Nama Lengkap")).toHaveValue("Nama Lama");
  });

  it("exposes an accessible H1 landmark on / and blocks background canvas zoom shortcuts while ExportFilenameDialog is open", () => {
    useCvStore.getState().loadSample("sample-software-engineer", { skipHistory: true });
    render(<CvEditorWorkspace />);

    const srHeading = screen.getByRole("heading", {
      level: 1,
      name: /AksaraCV — Editor CV Harvard ATS/i,
    });
    expect(srHeading).toBeInTheDocument();

    const zoomViewport = screen.getByTestId("a4-zoom-viewport");
    const zoomBefore = zoomViewport.getAttribute("data-zoom-percent");

    fireEvent.click(screen.getByRole("button", { name: /^Unduh PDF$/i }));
    expect(screen.getByRole("dialog", { name: /Unduh Dokumen PDF/i })).toBeInTheDocument();

    // Ctrl+- must NOT zoom the background A4 sheet while ExportFilenameDialog is open
    fireEvent.keyDown(window, { key: "-", ctrlKey: true });
    expect(zoomViewport.getAttribute("data-zoom-percent")).toBe(zoomBefore);
  });

  it("translates a populated CV cross-language via smart EN|ID dialog with Retry on 503, direct apply, success Undo toast, and instant blank-sheet switching", async () => {
    const sample = structuredClone(SAMPLE_CV_DRAFTS[0]!);
    const originalHeadline = sample.headline;
    const translatedDoc = {
      ...structuredClone(sample),
      id: "aksara-cv-document",
      cvLocale: "en" as const,
      headline: "Full-Stack Software Engineer · React, TypeScript & Node.js",
      summary: "Software Engineer with 3+ years of experience delivering accessible web apps.",
    };

    let attempt = 0;
    const fetchMock = vi.fn(async () => {
      attempt += 1;
      if (attempt === 1) {
        return new Response(
          JSON.stringify({
            error:
              "Layanan Terjemahkan CV AI sedang tidak tersedia karena konfigurasi GEMINI_API_KEY server belum aktif.",
          }),
          { status: 503, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(
        JSON.stringify({
          document: translatedDoc,
          targetLocale: "en",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<CvEditorWorkspace />);

    // 1. Clicking EN on a populated ID CV opens TranslateCvDialog
    fireEvent.click(screen.getByRole("button", { name: /^EN$/i }));
    const dialog = screen.getByRole("dialog", { name: /Ubah Bahasa CV ke English/i });
    expect(dialog).toBeInTheDocument();

    // 2. First attempt returns 503 -> honest inline error + Coba Lagi succeeds and applies directly
    fireEvent.click(within(dialog).getByRole("button", { name: /Terjemahkan Seluruh CV \(AI\)/i }));
    await waitFor(() => {
      expect(within(dialog).getByRole("alert")).toHaveTextContent(/GEMINI_API_KEY/i);
    });

    fireEvent.click(within(dialog).getByRole("button", { name: /Coba Lagi/i }));
    await waitFor(() => {
      expect(
        screen.queryByRole("dialog", { name: /Ubah Bahasa CV ke English/i })
      ).not.toBeInTheDocument();
    });

    expect(useCvStore.getState().document.cvLocale).toBe("en");
    expect(screen.getByLabelText("Headline atau Jabatan Target")).toHaveValue(
      "Full-Stack Software Engineer · React, TypeScript & Node.js"
    );

    // 3. Success toast offers inline 1-step Urungkan button restoring original Indonesian prose & locale
    const statusToast = screen.getByRole("status");
    expect(statusToast).toHaveTextContent(/CV berhasil diterjemahkan ke English/i);
    fireEvent.click(within(statusToast).getByRole("button", { name: /^Urungkan$/i }));

    expect(useCvStore.getState().document.cvLocale).toBe("id");
    expect(screen.getByLabelText("Headline atau Jabatan Target")).toHaveValue(originalHeadline);

    // 4. Explicit File -> Terjemahkan CV (EN ↔ ID) works on populated CV and warns on blank sheet
    fireEvent.click(screen.getByRole("button", { name: /^File$/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Terjemahkan CV \(EN ↔ ID\)/i }));
    const explicitDialog = screen.getByRole("dialog", { name: /Terjemahkan Isi CV/i });
    expect(explicitDialog).toBeInTheDocument();
    fireEvent.click(
      within(explicitDialog).getByRole("button", { name: /Tutup dialog terjemahan CV/i })
    );

    // 5. Blank sheet switches EN|ID instantaneously with zero dialog and guards File -> Terjemahkan CV
    act(() => {
      useCvStore.setState({ document: createEmptyCvDraft({ id: "aksara-cv-document" }) });
    });
    expect(useCvStore.getState().document.cvLocale).toBe("en");
    fireEvent.click(screen.getByRole("button", { name: /^ID$/i }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(useCvStore.getState().document.cvLocale).toBe("id");

    fireEvent.click(screen.getByRole("button", { name: /^File$/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Terjemahkan CV \(EN ↔ ID\)/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(/terlebih dahulu sebelum menerjemahkan/i);
  });

  it("connects ATS diagnostics gaps to AI Co-Writer and /wawancara, and supports 1-click post-import handoffs", async () => {
    process.env.NEXT_PUBLIC_ENABLE_AI = "true";

    const weakDoc = createEmptyCvDraft({
      id: "aksara-cv-document",
      cvLocale: "en",
      fullName: "Nadia Kusuma",
      headline: "Frontend Developer",
      contact: {
        email: "nadia@example.com",
        phone: "+62 812-0000-0000",
        location: "Jakarta",
        linkedin: "",
        portfolio: "",
      },
      summary: "Frontend developer focused on web user interfaces.",
      experiences: [
        {
          id: "exp-weak",
          company: "PT Digital",
          role: "Frontend Developer",
          location: "Jakarta",
          period: "2024 – Present",
          highlights: ["Helped build frontend screens for internal tools."],
        },
      ],
      skills: ["React", "TypeScript", "CSS"],
    });

    useCvStore.setState({
      document: weakDoc,
      jobDescription: "Frontend Engineer with React, TypeScript, GraphQL, and Docker experience",
      history: { past: [], future: [], lastRecordedAt: 0, lastSignature: null },
    });

    const fetchMock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
      void _init;
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/ai/rewrite") {
        return new Response(
          JSON.stringify({
            source: "fallback",
            suggestions: [
              "Engineered responsive React and GraphQL interfaces cutting manual effort by 35%.",
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(
        JSON.stringify({
          document: weakDoc,
          detectedLocale: "en",
          fileType: "pdf",
          warnings: [],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<CvEditorWorkspace />);

    // 1. ATS drawer surfaces actionable gaps with direct AI Co-Writer trigger & /wawancara link
    fireEvent.click(screen.getByRole("button", { name: /Skor ATS/i }));
    const atsDialog = screen.getByRole("dialog", { name: /Panel Skor ATS/i });
    expect(within(atsDialog).getByTestId("ats-actionable-gaps")).toBeInTheDocument();
    expect(within(atsDialog).getByTestId("ats-open-interview-link")).toHaveAttribute(
      "href",
      "/wawancara"
    );

    fireEvent.click(within(atsDialog).getByTestId("ats-optimize-weak-bullet-button"));

    await waitFor(() => {
      expect(
        screen.getByText(
          "Engineered responsive React and GraphQL interfaces cutting manual effort by 35%."
        )
      ).toBeInTheDocument();
    });
    // Verify rewrite request sent locale + section + mode cleanly
    const rewriteCall = fetchMock.mock.calls.find(([u]) => String(u) === "/api/ai/rewrite");
    expect(rewriteCall).toBeTruthy();
    const rewriteBody = JSON.parse(String(rewriteCall?.[1]?.body ?? "{}")) as {
      cvLocale?: string;
      section?: string;
      mode?: string;
    };
    expect(rewriteBody.cvLocale).toBe("en");
    expect(rewriteBody.section).toBe("experiences");
    expect(rewriteBody.mode).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Tutup asisten AI/i }));

    // 2. Post-import 1-click handoff to /wawancara (on blank sheet -> applies immediately and navigates)
    act(() => {
      useCvStore.setState({
        document: createEmptyCvDraft({ id: "aksara-cv-document" }),
      });
    });
    fireEvent.click(screen.getByTestId("toolbar-import-cv-button"));
    const importDialog = screen.getByRole("dialog", { name: /Impor CV \(PDF \/ DOCX\)/i });
    const fileInput = within(importDialog).getByTestId("cv-import-file-input");
    const pdfFile = new File(["%PDF-1.4\n%%EOF"], "Nadia-CV.pdf", { type: "application/pdf" });
    fireEvent.change(fileInput, { target: { files: [pdfFile] } });

    await waitFor(() => {
      expect(within(importDialog).getByTestId("import-post-handoff")).toBeInTheDocument();
    });

    fireEvent.click(within(importDialog).getByTestId("import-apply-open-ats"));
    expect(useCvStore.getState().document.fullName).toBe("Nadia Kusuma");
    expect(screen.getByRole("dialog", { name: /Panel Skor ATS/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Tutup panel skor ATS/i }));

    // 3. Post-import 1-click handoff to /wawancara (on blank sheet -> applies and routes)
    act(() => {
      useCvStore.setState({
        document: createEmptyCvDraft({ id: "aksara-cv-document" }),
      });
    });
    fireEvent.click(screen.getByTestId("toolbar-import-cv-button"));
    const importDialog2 = screen.getByRole("dialog", { name: /Impor CV \(PDF \/ DOCX\)/i });
    fireEvent.change(within(importDialog2).getByTestId("cv-import-file-input"), {
      target: { files: [pdfFile] },
    });

    await waitFor(() => {
      expect(within(importDialog2).getByTestId("import-post-handoff")).toBeInTheDocument();
    });

    fireEvent.click(within(importDialog2).getByTestId("import-apply-open-interview"));
    expect(useCvStore.getState().document.fullName).toBe("Nadia Kusuma");
    expect(pushMock).toHaveBeenCalledWith("/wawancara");
  });

  it("renders remaining A4 lines inside the desktop and mobile page capsules", () => {
    const noop = () => {};
    render(
      <DocsHeaderBar
        document={structuredClone(SAMPLE_CV_DRAFTS[0]!)}
        atsScore={86}
        pageCount={1}
        pageBudget={{
          pageCount: 1,
          remainingHeightPx: 204,
          approxLinesRemaining: 12,
          fillPercent: 80,
        }}
        canUndo={false}
        canRedo={false}
        zoom={{
          mode: "fit",
          fitZoom: 1,
          zoomPercent: 100,
          canZoomIn: true,
          canZoomOut: true,
          onZoomIn: noop,
          onZoomOut: noop,
          onSelectPreset: noop,
          onSelectFit: noop,
        }}
        onPreviewSample={noop}
        onRequestResetBlank={noop}
        onRequestLocaleSwitch={noop}
        onToggleSection={noop}
        onMoveSection={noop}
        onResetSectionOrder={noop}
        onUndo={noop}
        onRedo={noop}
        onOpenAtsDrawer={noop}
        onExportJson={() => "{}"}
        onImportJsonContent={noop}
        onOpenImportCvModal={noop}
        onOpenTranslateModal={noop}
        onError={noop}
      />
    );

    const desktopCapsule = screen.getByTestId("a4-page-capsule");
    expect(within(desktopCapsule).getByTestId("a4-page-count-badge")).toHaveTextContent(
      "1 Hal. A4"
    );
    expect(within(desktopCapsule).getByTestId("a4-page-headroom")).toHaveTextContent(
      "Sisa ~12 brs"
    );

    fireEvent.click(screen.getByRole("button", { name: "Buka menu editor" }));
    const mobileCapsule = screen.getByTestId("mobile-a4-page-capsule");
    expect(mobileCapsule).toHaveTextContent("1 Hal. A4");
    expect(mobileCapsule).toHaveTextContent("Sisa ~12 brs");
  });
});
