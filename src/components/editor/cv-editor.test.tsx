import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCvStore } from "@/store/cv-store";
import { CvEditorWorkspace } from "./cv-editor-workspace";

describe("CvEditorWorkspace (Google Docs Pure Harvard Editor)", () => {
  beforeEach(() => {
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

  it("rewrites an inline experience bullet via AI Co-Writer and applies the selected suggestion", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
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

    render(<CvEditorWorkspace />);

    const aiButtons = screen.getAllByRole("button", { name: /Bantu AI perbaiki/i });
    fireEvent.click(aiButtons[0]!);

    await waitFor(() => {
      expect(
        screen.getByText("Mengoptimalkan pipeline build Next.js sehingga waktu deploy turun 45%.")
      ).toBeInTheDocument();
    });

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
});
