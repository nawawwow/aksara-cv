import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCvStore } from "@/store/cv-store";
import { CvEditorWorkspace } from "./cv-editor-workspace";

describe("CvEditorWorkspace (Google Docs Pure Harvard Editor)", () => {
  const originalEnableAi = process.env.NEXT_PUBLIC_ENABLE_AI;

  beforeEach(() => {
    delete process.env.NEXT_PUBLIC_ENABLE_AI;
    window.localStorage.clear();
    window.sessionStorage.clear();
    const firstId = useCvStore.getState().createDraft("sample-software-engineer");
    for (const draft of [...useCvStore.getState().drafts]) {
      if (draft.id !== firstId) {
        useCvStore.getState().deleteDraft(draft.id);
      }
    }
    useCvStore.getState().setJobDescription("");
  });

  afterEach(() => {
    if (originalEnableAi === undefined) {
      delete process.env.NEXT_PUBLIC_ENABLE_AI;
    } else {
      process.env.NEXT_PUBLIC_ENABLE_AI = originalEnableAi;
    }
    vi.restoreAllMocks();
  });

  it("edits Harvard CV fields directly inline on the A4 sheet and switches ID/EN section headers", () => {
    const { container } = render(<CvEditorWorkspace />);

    const nameInput = screen.getByLabelText("Nama Lengkap");
    fireEvent.change(nameInput, { target: { value: "Citra Dewi" } });

    expect(screen.getByDisplayValue("Citra Dewi")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Citra Dewi" })).toBeInTheDocument();

    const enToggle = screen.getByRole("button", { name: /^EN$/i });
    fireEvent.click(enToggle);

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

  it("opens sample CV as a read-only preview first and only creates a draft when confirmed, with zero toast banner", () => {
    render(<CvEditorWorkspace />);

    expect(useCvStore.getState().drafts).toHaveLength(1);
    expect(screen.getByRole("button", { name: /Draf \(1\)/i })).toBeInTheDocument();

    // Open Muat Contoh menu and choose Admin Operasional sample
    fireEvent.click(screen.getByRole("button", { name: /Muat Contoh/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Admin Operasional/i }));

    // Preview modal opens while draft count remains 1 (not auto-created)
    const dialog = screen.getByRole("dialog", { name: /Pratinjau contoh CV/i });
    expect(dialog).toBeInTheDocument();
    expect(useCvStore.getState().drafts).toHaveLength(1);
    expect(screen.getByRole("button", { name: /Draf \(1\)/i })).toBeInTheDocument();

    // Closing preview leaves drafts untouched
    fireEvent.click(screen.getByRole("button", { name: /Tutup pratinjau contoh/i }));
    expect(screen.queryByRole("dialog", { name: /Pratinjau contoh CV/i })).not.toBeInTheDocument();
    expect(useCvStore.getState().drafts).toHaveLength(1);

    // Re-open preview and confirm "Jadikan Draf Baru"
    fireEvent.click(screen.getByRole("button", { name: /Muat Contoh/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Admin Operasional/i }));
    fireEvent.click(screen.getByRole("button", { name: /Jadikan Draf Baru/i }));

    // Draft is now created cleanly, modal closes, and no workspace banner appears
    expect(screen.queryByRole("dialog", { name: /Pratinjau contoh CV/i })).not.toBeInTheDocument();
    expect(useCvStore.getState().drafts).toHaveLength(2);
    expect(screen.getByRole("button", { name: /Draf \(2\)/i })).toBeInTheDocument();
    expect(screen.queryByText(/dimuat sebagai draf baru/i)).not.toBeInTheDocument();
  });

  it("shows floating error toast and focuses Full Name when exporting DOCX with empty name, and shows zero banner on success", () => {
    render(<CvEditorWorkspace />);

    const nameInput = screen.getByLabelText("Nama Lengkap");
    fireEvent.change(nameInput, { target: { value: "" } });

    fireEvent.click(screen.getByRole("button", { name: /Unduh DOCX/i }));

    expect(screen.getByRole("alert")).toHaveTextContent(/Isi nama lengkap Anda/i);
    expect(document.activeElement).toBe(nameInput);

    // Dismissing manually hides the floating toast cleanly
    fireEvent.click(screen.getByRole("button", { name: /Tutup notifikasi error/i }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("controls actual-fit A4 zoom via floating ZoomControls pill and presets", () => {
    render(<CvEditorWorkspace />);

    const viewport = screen.getByTestId("a4-zoom-viewport");
    const zoomBtn = screen.getByTestId("zoom-percent-button");
    expect(zoomBtn).toHaveTextContent("100%");
    expect(viewport).toHaveAttribute("data-zoom-percent", "100");

    // Step up to 125%
    fireEvent.click(screen.getByRole("button", { name: /Perbesar zoom/i }));
    expect(zoomBtn).toHaveTextContent("125%");
    expect(viewport).toHaveAttribute("data-zoom-percent", "125");

    // Open preset menu and pick 75%
    fireEvent.click(zoomBtn);
    fireEvent.click(screen.getByRole("menuitem", { name: "75%" }));
    expect(zoomBtn).toHaveTextContent("75%");
    expect(viewport).toHaveAttribute("data-zoom-percent", "75");

    // Reset to Pas Layar
    fireEvent.click(screen.getByRole("button", { name: /^Pas Layar$/i }));
    expect(zoomBtn).toHaveTextContent("100%");
  });

  it("opens the slide-over mobile left drawer and compact export dropdown cleanly", () => {
    render(<CvEditorWorkspace />);

    // Open mobile left menu drawer
    fireEvent.click(screen.getByRole("button", { name: /Buka menu editor/i }));
    const drawer = screen.getByRole("dialog", { name: /Menu editor mobile/i });
    expect(drawer).toBeInTheDocument();

    // Selecting a sample from mobile drawer closes drawer and opens SamplePreviewModal
    fireEvent.click(screen.getByRole("button", { name: /Admin Operasional/i }));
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

    // Switch sample via compact mobile dropdown
    fireEvent.click(
      modal.getByRole("button", { name: /Pilih contoh CV, saat ini Software Engineer/i })
    );
    fireEvent.click(modal.getByRole("menuitem", { name: /Fresh Graduate Manajemen/i }));
    expect(
      screen.getByRole("dialog", { name: /Pratinjau contoh CV: Fresh Graduate Manajemen/i })
    ).toBeInTheDocument();

    // Zoom inside modal independently
    const modalZoomBtn = modal.getByTestId("sample-zoom-percent-button");
    expect(modalZoomBtn).toHaveTextContent("100%");
    fireEvent.click(modal.getByRole("button", { name: /Perbesar zoom/i }));
    expect(modalZoomBtn).toHaveTextContent("125%");

    // Pressing Escape when modal zoom popover is open closes ONLY the popover, keeping modal open
    fireEvent.click(modalZoomBtn);
    expect(modal.getByRole("menu", { name: /Pilih tingkat zoom/i })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(modal.queryByRole("menu", { name: /Pilih tingkat zoom/i })).not.toBeInTheDocument();
    expect(
      screen.getByRole("dialog", { name: /Pratinjau contoh CV: Fresh Graduate Manajemen/i })
    ).toBeInTheDocument();

    // Ctrl+= while modal is open zooms the modal instead of the background editor
    const mainZoomBtn = screen.getByTestId("zoom-percent-button");
    expect(mainZoomBtn).toHaveTextContent("100%");
    fireEvent.keyDown(window, { key: "=", ctrlKey: true });
    expect(modalZoomBtn).toHaveTextContent("150%");
    expect(mainZoomBtn).toHaveTextContent("100%");
  });

  it("allows clearing draft title during typing, restores fallback on blur, and guards destructive actions with ConfirmDialog", () => {
    render(<CvEditorWorkspace />);

    const titleInput = screen.getByLabelText("Judul dokumen draf CV");
    fireEvent.change(titleInput, { target: { value: "" } });
    expect(titleInput).toHaveValue("");
    fireEvent.blur(titleInput);
    expect(titleInput).toHaveValue("CV Harvard");

    // Guard Kosongkan Lembar Ini with ConfirmDialog
    fireEvent.click(screen.getByRole("button", { name: /Draf \(1\)/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Kosongkan Lembar Ini/i }));
    const confirmDialog = screen.getByRole("alertdialog");
    expect(confirmDialog).toBeInTheDocument();

    // Canceling keeps fullName intact
    fireEvent.click(within(confirmDialog).getByRole("button", { name: /Batal/i }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Nama Lengkap")).toHaveValue("Raka Pratama");

    // Confirming clears the sheet
    fireEvent.click(screen.getByRole("button", { name: /Draf \(1\)/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Kosongkan Lembar Ini/i }));
    fireEvent.click(screen.getByRole("button", { name: /Ya, Kosongkan/i }));
    expect(screen.getByLabelText("Nama Lengkap")).toHaveValue("");

    // First click on + Tambah in an empty Certifications section immediately adds Sertifikasi 2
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

    // Edit fullName inline
    const nameInput = screen.getByLabelText("Nama Lengkap");
    fireEvent.change(nameInput, { target: { value: "Dewi Lestari" } });
    expect(nameInput).toHaveValue("Dewi Lestari");
    expect(undoBtn).not.toBeDisabled();

    // Undo via Ctrl+Z restores original sample name
    fireEvent.keyDown(nameInput, { key: "z", ctrlKey: true });
    expect(nameInput).toHaveValue("Raka Pratama");
    expect(undoBtn).toBeDisabled();
    expect(redoBtn).not.toBeDisabled();

    // Redo via Ctrl+Shift+Z reapplies Dewi Lestari
    fireEvent.keyDown(nameInput, { key: "z", ctrlKey: true, shiftKey: true });
    expect(nameInput).toHaveValue("Dewi Lestari");

    // Open AtsDrawer and fire Ctrl+Z inside JD textarea -> must NOT undo the underlying CV
    fireEvent.click(screen.getByRole("button", { name: /Skor ATS/i }));
    const jdBox = screen.getByLabelText(/Deskripsi Lowongan Target/i);
    fireEvent.keyDown(jdBox, { key: "z", ctrlKey: true });
    expect(screen.getByLabelText("Nama Lengkap")).toHaveValue("Dewi Lestari");

    // Close AtsDrawer and undo via toolbar button
    fireEvent.click(screen.getByRole("button", { name: /Tutup panel skor ATS/i }));
    fireEvent.click(undoBtn);
    expect(screen.getByLabelText("Nama Lengkap")).toHaveValue("Raka Pratama");

    // Destructive "Kosongkan Lembar Ini" is undoable via toolbar Undo button
    fireEvent.click(screen.getByRole("button", { name: /Draf \(1\)/i }));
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

    // Open desktop Seksi menu and move Pendidikan up twice (above Proyek and Pengalaman Kerja)
    fireEvent.click(screen.getByRole("button", { name: /Seksi \(7\/7\)/i }));
    const moveEduUp = screen.getByRole("button", { name: "Naikkan seksi Pendidikan" });
    fireEvent.click(moveEduUp);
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

    // Reset Urutan Default appears and restores default Harvard sequence
    const resetOrderBtn = screen.getByRole("button", { name: /Reset Urutan Default/i });
    fireEvent.click(resetOrderBtn);
    expect(getEditorOrder().slice(0, 4)).toEqual([
      "summary",
      "experiences",
      "projects",
      "educations",
    ]);
    expect(screen.queryByRole("button", { name: /Reset Urutan Default/i })).not.toBeInTheDocument();

    // Mobile drawer also exposes Undo/Redo and section reorder controls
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
});
