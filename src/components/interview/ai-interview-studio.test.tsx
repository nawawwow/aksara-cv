import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEmptyCvDraft, SAMPLE_CV_DRAFTS } from "@/lib/cv-fixtures";
import { useCvStore } from "@/store/cv-store";
import { AiInterviewStudio, clearInterviewSession } from "./ai-interview-studio";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
  }),
}));

describe("AiInterviewStudio (/wawancara)", () => {
  beforeEach(() => {
    pushMock.mockReset();
    window.sessionStorage.clear();
    clearInterviewSession();
    useCvStore.setState({
      document: createEmptyCvDraft(),
      hasHydrated: true,
      history: { past: [], future: [], lastRecordedAt: 0, lastSignature: null },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("conducts multi-bubble step-by-step chat with staggered reveal, adaptive probing chip, auto-focus, non-destructive Undo-able merge, and redirects to /", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            bubbles: [
              "Halo! Aku konsultan karier AksaraCV yang siap bantu nyusun CV-mu santai tapi rapi.",
              "Biar lebih akrab, nama lengkap kamu siapa?",
            ],
            reply:
              "Halo! Aku konsultan karier AksaraCV yang siap bantu nyusun CV-mu santai tapi rapi.\n\nBiar lebih akrab, nama lengkap kamu siapa?",
            intent: "rapport",
            stage: "profile",
            stageIndex: 1,
            stageLabel: "Profil & Target Peran",
            readyToFinalize: false,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            bubbles: [
              "Salam kenal, Sinta! Posisi Data Analyst itu lagi banyak dicari banget.",
              "Boleh aku kulik sedikit—di proyek analisis terakhir, bagian apa yang paling banyak kamu pegang sendiri?",
            ],
            reply:
              "Salam kenal, Sinta! Posisi Data Analyst itu lagi banyak dicari banget.\n\nBoleh aku kulik sedikit—di proyek analisis terakhir, bagian apa yang paling banyak kamu pegang sendiri?",
            intent: "probe_deeper",
            stage: "experiences",
            stageIndex: 2,
            stageLabel: "Pengalaman Kerja",
            readyToFinalize: false,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            bubbles: [
              "Oke santai, kita lanjut topik lain ya.",
              "Latar belakang pendidikan terakhir kamu di mana?",
            ],
            reply:
              "Oke santai, kita lanjut topik lain ya.\n\nLatar belakang pendidikan terakhir kamu di mana?",
            intent: "transition",
            stage: "educations",
            stageIndex: 4,
            stageLabel: "Pendidikan",
            readyToFinalize: true,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            summaryMessage: "Profil CV Sinta sudah tersusun rapi dan siap diterapkan.",
            highlights: ["Identitas Sinta Larasati", "Keahlian utama"],
            patch: {
              fullName: "Sinta Larasati",
              headline: "Data Analyst · SQL & Tableau",
              skills: ["SQL", "Tableau", "Excel"],
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );
    vi.stubGlobal("fetch", fetchMock);

    render(<AiInterviewStudio />);

    // 1. Minimal header: sr-only page H1 + back link + stage indicator, zero editor toolbar clutter
    expect(
      screen.getByRole("heading", { level: 1, name: /Wawancara AI Penyusun CV AksaraCV/i })
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Kembali/i })).toHaveAttribute("href", "/");
    expect(screen.queryByRole("button", { name: /Unduh PDF/i })).not.toBeInTheDocument();

    // Bubble 1 arrives first, then Bubble 2 finishes staggered reveal and focuses the input
    await waitFor(
      () => {
        expect(screen.getByText(/Biar lebih akrab, nama lengkap kamu siapa/i)).toBeInTheDocument();
      },
      { timeout: 3000 }
    );
    expect(screen.getAllByTestId("assistant-bubble")).toHaveLength(2);
    expect(screen.getByTestId("interview-stage-indicator")).toHaveTextContent(
      "Tahap 1/6 · Profil & Target Peran"
    );

    // 2. Reply to first question (cursor should auto-focus composer after staggered reveal finishes)
    const input = screen.getByLabelText("Balas pertanyaan wawancara AI");
    await waitFor(() => {
      expect(input).toHaveFocus();
    });
    fireEvent.change(input, {
      target: { value: "Nama saya Sinta Larasati, melamar Data Analyst." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Kirim jawaban" }));

    await waitFor(
      () => {
        expect(
          screen.getByText(/bagian apa yang paling banyak kamu pegang sendiri/i)
        ).toBeInTheDocument();
      },
      { timeout: 3000 }
    );
    expect(screen.getByTestId("interview-stage-indicator")).toHaveTextContent(
      "Tahap 2/6 · Pengalaman Kerja"
    );
    // Focus automatically returns to chat composer after staggered multi-bubble reply completes
    await waitFor(() => {
      expect(input).toHaveFocus();
    });
    // Cross-stage probe_deeper (profile -> experiences) must record probe count = 1 in session
    expect(
      JSON.parse(window.sessionStorage.getItem("aksara-cv:interview-session-v1") ?? "{}")
        .currentTopicProbeCount
    ).toBe(1);

    // 3. During probe_deeper, chip updates contextually to "Lanjut topik lain"
    const skipBtn = screen.getByRole("button", { name: /^Lanjut topik lain$/i });
    skipBtn.focus();
    fireEvent.click(skipBtn);
    await waitFor(
      () => {
        expect(
          screen.getByText(/Latar belakang pendidikan terakhir kamu di mana/i)
        ).toBeInTheDocument();
      },
      { timeout: 3000 }
    );
    await waitFor(() => {
      expect(input).toHaveFocus();
    });

    // 4. Finalize & view summary card (H2 heading, composer disabled & does not steal focus)
    fireEvent.click(screen.getByRole("button", { name: /Selesai & Susun CV/i }));
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { level: 2, name: /Draf CV Siap Diterapkan/i })
      ).toBeInTheDocument();
    });
    expect(input).not.toHaveFocus();

    // User can also choose Lanjut Edit di Chat, then re-finalize — here we test direct apply
    fireEvent.click(screen.getByRole("button", { name: /Terapkan ke Lembar CV/i }));

    expect(useCvStore.getState().document.fullName).toBe("Sinta Larasati");
    expect(useCvStore.getState().document.skills).toEqual(["SQL", "Tableau", "Excel"]);
    expect(useCvStore.getState().canUndo()).toBe(true);
    expect(window.sessionStorage.getItem("aksara-cv:interview-session-v1")).toBeNull();
    expect(pushMock).toHaveBeenCalledWith("/");

    // Undo restores previous document state cleanly in 1 step
    useCvStore.getState().undo();
    expect(useCvStore.getState().document.fullName).toBe("");
  });

  it("persists multi-bubble conversation in sessionStorage across remount and shows honest Retry error when API returns 503", async () => {
    useCvStore.setState({
      document: structuredClone(SAMPLE_CV_DRAFTS[0]!),
      hasHydrated: true,
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error:
              "Layanan Wawancara AI sedang tidak tersedia karena konfigurasi GEMINI_API_KEY server belum aktif.",
          }),
          { status: 503, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            bubbles: [
              "Halo Raka! CV kamu udah rapi banget.",
              "Bagian mana dari CV kamu yang ingin kita lengkapi hari ini?",
            ],
            reply:
              "Halo Raka! CV kamu udah rapi banget.\n\nBagian mana dari CV kamu yang ingin kita lengkapi hari ini?",
            intent: "rapport",
            stage: "experiences",
            stageIndex: 2,
            stageLabel: "Pengalaman Kerja",
            readyToFinalize: false,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );
    vi.stubGlobal("fetch", fetchMock);

    const { unmount } = render(<AiInterviewStudio />);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/GEMINI_API_KEY/i);
    });

    // Retry succeeds cleanly and reveals both bubbles
    fireEvent.click(screen.getByRole("button", { name: /Coba Lagi/i }));
    await waitFor(
      () => {
        expect(
          screen.getByText(/Bagian mana dari CV kamu yang ingin kita lengkapi/i)
        ).toBeInTheDocument();
      },
      { timeout: 3000 }
    );

    // Remount restores all bubbles immediately without calling /api/ai/interview again
    unmount();
    render(<AiInterviewStudio />);
    expect(screen.getAllByTestId("assistant-bubble")).toHaveLength(2);
    expect(
      screen.getByText(/Bagian mana dari CV kamu yang ingin kita lengkapi/i)
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
