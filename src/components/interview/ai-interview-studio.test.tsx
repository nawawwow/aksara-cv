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

  it("conducts step-by-step chat, supports skip & finalize, applies non-destructive Undo-able merge, and redirects to /", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            reply: "Halo! Siapa nama lengkap Anda dan posisi apa yang sedang Anda lamar?",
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
            reply: "Baik Sinta! Ceritakan pengalaman kerja atau magang terakhir Anda.",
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
            reply: "Oke kita lewati dulu. Apa latar belakang pendidikan terakhir Anda?",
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

    // 1. Minimal header: back link + stage indicator, zero editor toolbar clutter
    expect(screen.getByRole("link", { name: /Kembali/i })).toHaveAttribute("href", "/");
    expect(screen.queryByRole("button", { name: /Unduh PDF/i })).not.toBeInTheDocument();

    await waitFor(() => {
      expect(
        screen.getByText(/Siapa nama lengkap Anda dan posisi apa yang sedang Anda lamar/i)
      ).toBeInTheDocument();
    });
    expect(screen.getByTestId("interview-stage-indicator")).toHaveTextContent(
      "Tahap 1/6 · Profil & Target Peran"
    );

    // 2. Reply to first question (cursor should auto-focus composer after initial AI response)
    const input = screen.getByLabelText("Balas pertanyaan wawancara AI");
    expect(input).toHaveFocus();
    fireEvent.change(input, {
      target: { value: "Nama saya Sinta Larasati, melamar Data Analyst." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Kirim jawaban" }));

    await waitFor(() => {
      expect(
        screen.getByText(/Ceritakan pengalaman kerja atau magang terakhir Anda/i)
      ).toBeInTheDocument();
    });
    expect(screen.getByTestId("interview-stage-indicator")).toHaveTextContent(
      "Tahap 2/6 · Pengalaman Kerja"
    );
    // Focus automatically returns to chat composer after AI finishes responding
    expect(input).toHaveFocus();

    // 3. Click Lewati chip to skip current topic; focus should return to composer after AI responds
    const skipBtn = screen.getByRole("button", { name: /^Lewati$/i });
    skipBtn.focus();
    fireEvent.click(skipBtn);
    await waitFor(() => {
      expect(screen.getByText(/latar belakang pendidikan terakhir Anda/i)).toBeInTheDocument();
    });
    expect(input).toHaveFocus();

    // 4. Finalize & view summary card (composer is disabled, should not steal focus)
    fireEvent.click(screen.getByRole("button", { name: /Selesai & Susun CV/i }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /Draf CV Siap Diterapkan/i })).toBeInTheDocument();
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

  it("persists conversation in sessionStorage across remount and shows honest Retry error when API returns 503", async () => {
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
            reply: "Halo Raka! Bagian mana dari CV Anda yang ingin kita lengkapi hari ini?",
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

    // Retry succeeds cleanly
    fireEvent.click(screen.getByRole("button", { name: /Coba Lagi/i }));
    await waitFor(() => {
      expect(
        screen.getByText(/Bagian mana dari CV Anda yang ingin kita lengkapi/i)
      ).toBeInTheDocument();
    });

    // Remount restores conversation without calling /api/ai/interview again
    unmount();
    render(<AiInterviewStudio />);
    expect(
      screen.getByText(/Bagian mana dari CV Anda yang ingin kita lengkapi/i)
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
