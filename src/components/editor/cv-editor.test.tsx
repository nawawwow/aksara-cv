import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCvStore } from "@/store/cv-store";
import { CvEditorWorkspace } from "./cv-editor-workspace";

describe("CvEditorWorkspace (/buat-cv)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    // Reset store to a fresh starter draft before each test
    const firstId = useCvStore.getState().createDraft("harvard", "sample-software-engineer");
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

  it("updates live A4 preview immediately when editing personal info and toggling CV language", () => {
    const { container } = render(<CvEditorWorkspace />);

    const nameInput = screen.getByLabelText(/Nama Lengkap/i);
    fireEvent.change(nameInput, { target: { value: "Citra Dewi" } });

    expect(screen.getByRole("heading", { level: 1, name: "Citra Dewi" })).toBeInTheDocument();

    const enToggle = screen.getByRole("button", { name: /Bahasa Inggris/i });
    fireEvent.click(enToggle);

    expect(screen.getByText("Work Experience")).toBeInTheDocument();
    expect(container.querySelector("#aksara-a4-sheet")).not.toBeNull();
  });

  it("shows photo uploader only when Modern ATS template is selected", () => {
    render(<CvEditorWorkspace />);

    expect(screen.queryByLabelText(/Unggah Foto Profil/i)).not.toBeInTheDocument();

    const modernBtn = screen.getByRole("button", { name: /Modern ATS/i });
    fireEvent.click(modernBtn);

    expect(screen.getByLabelText(/Unggah Foto Profil/i)).toBeInTheDocument();
  });

  it("toggles between Edit and Preview PDF modes in the mobile bottom action bar", () => {
    render(<CvEditorWorkspace />);

    const previewSwitch = screen.getByRole("button", { name: /Preview PDF/i });
    const editSwitch = screen.getByRole("button", { name: /^Edit$/i });

    expect(previewSwitch.className).toContain("min-h-[44px]");
    expect(editSwitch.className).toContain("min-h-[44px]");

    fireEvent.click(previewSwitch);
    expect(previewSwitch).toHaveAttribute("aria-pressed", "true");
    expect(editSwitch).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(editSwitch);
    expect(editSwitch).toHaveAttribute("aria-pressed", "true");
  });

  it("evaluates ATS keyword matching live when pasting a target job description", () => {
    render(<CvEditorWorkspace />);

    const jdBox = screen.getByLabelText(/Deskripsi Lowongan Target/i);
    fireEvent.change(jdBox, {
      target: { value: "Dibutuhkan Frontend Engineer menguasai Docker dan Kubernetes" },
    });

    expect(screen.getByText("Docker")).toBeInTheDocument();
    expect(screen.getByText("Kubernetes")).toBeInTheDocument();
  });

  it("rewrites an experience bullet via AI Co-Writer and applies the selected suggestion", async () => {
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

    const aiButtons = screen.getAllByRole("button", { name: /Perbaiki dengan AI/i });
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
});
