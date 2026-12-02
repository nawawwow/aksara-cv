import { StrictMode } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEmptyCvDraft, SAMPLE_CV_DRAFTS } from "@/lib/cv-fixtures";
import { useCvStore } from "@/store/cv-store";
import { AiInterviewStudio, clearInterviewSession } from "./ai-interview-studio";
import { INTERVIEW_TTS_MUTED_STORAGE_KEY, resetTtsMutedPreference } from "./use-interview-tts";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
  }),
}));

function setupAudioAndUrlMocks(options?: { autoEndMs?: number }) {
  const autoEndMs = options?.autoEndMs ?? 5;
  let blobSeq = 0;
  const createdUrls: string[] = [];
  const revokedUrls: string[] = [];
  const playedUrls: string[] = [];

  vi.stubGlobal("URL", {
    ...URL,
    createObjectURL: vi.fn(() => {
      blobSeq += 1;
      const url = `blob:mock-tts-${blobSeq}`;
      createdUrls.push(url);
      return url;
    }),
    revokeObjectURL: vi.fn((url: string) => {
      revokedUrls.push(url);
    }),
  });

  class MockAudio {
    src = "";
    onended: (() => void) | null = null;
    onerror: (() => void) | null = null;
    private timer: ReturnType<typeof setTimeout> | null = null;

    constructor(src: string) {
      this.src = src;
    }

    play = vi.fn(() => {
      playedUrls.push(this.src);
      if (autoEndMs >= 0) {
        this.timer = setTimeout(() => {
          this.onended?.();
        }, autoEndMs);
      }
      return Promise.resolve();
    });

    pause = vi.fn(() => {
      if (this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
      }
    });
  }

  vi.stubGlobal("Audio", MockAudio);
  return { createdUrls, revokedUrls, playedUrls };
}

function makeMockWavResponse(): Response {
  // Minimal 4-byte RIFF marker payload for jsdom Blob tests
  return new Response(new Uint8Array([82, 73, 70, 70]), {
    status: 200,
    headers: { "Content-Type": "audio/wav" },
  });
}

describe("AiInterviewStudio (/wawancara)", () => {
  beforeEach(() => {
    pushMock.mockReset();
    window.sessionStorage.clear();
    window.localStorage.clear();
    clearInterviewSession();
    resetTtsMutedPreference();
    useCvStore.setState({
      document: createEmptyCvDraft(),
      jobDescription: "",
      hasHydrated: true,
      history: { past: [], future: [], lastRecordedAt: 0, lastSignature: null },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("conducts multi-bubble step-by-step chat with synchronized per-bubble TTS, adaptive probing chip, auto-focus, non-destructive Undo-able merge, and redirects to /", async () => {
    const { playedUrls } = setupAudioAndUrlMocks({ autoEndMs: 5 });

    const interviewResponses = [
      {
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
      },
      {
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
      },
      {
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
      },
      {
        summaryMessage: "Profil CV Sinta sudah tersusun rapi dan siap diterapkan.",
        highlights: ["Identitas Sinta Larasati", "Keahlian utama"],
        targetJobDescription: "Dicari Data Analyst menguasai SQL, Tableau, dan Excel.",
        patch: {
          fullName: "Sinta Larasati",
          headline: "Data Analyst · SQL & Tableau",
          contact: {
            email: "sinta.larasati@example.id",
            phone: "+62 812-3456-7890",
            location: "Jakarta",
          },
          summary:
            "Data Analyst berpengalaman membangun dashboard SQL dan Tableau untuk mendukung keputusan bisnis harian.",
          experiences: [
            {
              company: "PT Data Cerdas",
              role: "Data Analyst",
              location: "Jakarta",
              period: "Jan 2024 - Sekarang",
              highlights: [
                "Menganalisis 150 ribu transaksi bulanan menggunakan SQL dan memangkas waktu pelaporan 40%.",
                "Membangun 12 dashboard Tableau interaktif yang digunakan oleh 35 manajer operasional.",
              ],
            },
          ],
          educations: [
            {
              institution: "Universitas Indonesia",
              degree: "S1",
              fieldOfStudy: "Statistika",
              location: "Depok",
              period: "2019 - 2023",
              gpa: "3.82/4.00",
              highlights: [],
            },
          ],
          skills: ["SQL", "Tableau", "Excel"],
        },
      },
    ];

    let interviewCallIdx = 0;
    const ttsSpokenTexts: string[] = [];

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/ai/tts") {
        const body = JSON.parse(String(init?.body ?? "{}")) as { text?: string };
        ttsSpokenTexts.push(body.text ?? "");
        return makeMockWavResponse();
      }
      const payload = interviewResponses[interviewCallIdx++];
      return new Response(JSON.stringify(payload), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<AiInterviewStudio />);

    // 1. Minimal header: sr-only page H1 + back link + stage indicator + unmuted TTS toggle, zero editor clutter
    expect(
      screen.getByRole("heading", { level: 1, name: /Wawancara AI Penyusun CV AksaraCV/i })
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Kembali/i })).toHaveAttribute("href", "/");
    expect(screen.queryByRole("button", { name: /Unduh PDF/i })).not.toBeInTheDocument();
    expect(screen.getByTestId("interview-tts-mute-button")).toHaveAttribute(
      "aria-pressed",
      "false"
    );

    // Synchronized single-request-per-turn TTS reveals all bubbles and plays 1 unified WAV clip
    await waitFor(
      () => {
        expect(screen.getByText(/Biar lebih akrab, nama lengkap kamu siapa/i)).toBeInTheDocument();
      },
      { timeout: 3000 }
    );
    expect(screen.getAllByTestId("assistant-bubble")).toHaveLength(2);
    expect(ttsSpokenTexts).toEqual([
      "Halo! Aku konsultan karier AksaraCV yang siap bantu nyusun CV-mu santai tapi rapi.\n\nBiar lebih akrab, nama lengkap kamu siapa?",
    ]);
    expect(playedUrls).toHaveLength(1);
    expect(screen.getByTestId("interview-stage-indicator")).toHaveTextContent(
      "Tahap 1/6 · Profil & Target Peran"
    );

    // 2. Reply to first question (cursor should auto-focus composer on final bubble)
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
    await waitFor(() => {
      expect(input).toHaveFocus();
    });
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
    // 3 chat turns -> exactly 3 unified TTS requests (1 per turn, zero concurrent burst)
    expect(ttsSpokenTexts).toHaveLength(3);

    // 4. Finalize & view summary card with deterministic ATS Score preview (must NOT invoke /api/ai/tts)
    fireEvent.click(screen.getByRole("button", { name: /Selesai & Susun CV/i }));
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { level: 2, name: /Draf CV Siap Diterapkan/i })
      ).toBeInTheDocument();
    });
    expect(input).not.toHaveFocus();
    expect(ttsSpokenTexts).toHaveLength(3);
    expect(screen.getByTestId("interview-ats-preview")).toBeInTheDocument();
    expect(screen.getByTestId("interview-ats-score-badge")).toHaveTextContent(
      /^(9[0-9]|100)\/100$/
    );

    // Apply to CV cleanly with 1-step Undo support and sync extracted target JD into store
    fireEvent.click(screen.getByRole("button", { name: /Terapkan ke Lembar CV/i }));

    expect(useCvStore.getState().document.fullName).toBe("Sinta Larasati");
    expect(useCvStore.getState().document.skills).toEqual(["SQL", "Tableau", "Excel"]);
    expect(useCvStore.getState().jobDescription).toBe(
      "Dicari Data Analyst menguasai SQL, Tableau, dan Excel."
    );
    expect(useCvStore.getState().canUndo()).toBe(true);
    expect(window.sessionStorage.getItem("aksara-cv:interview-session-v1")).toBeNull();
    expect(pushMock).toHaveBeenCalledWith("/");

    useCvStore.getState().undo();
    expect(useCvStore.getState().document.fullName).toBe("");
  });

  it("hard-disconnects TTS on mute: aborts all concurrent prefetched fetches, immediately reveals remaining bubbles, and makes zero /api/ai/tts calls on subsequent turns", async () => {
    setupAudioAndUrlMocks({ autoEndMs: 5 });

    let interviewCalls = 0;
    let ttsCalls = 0;
    const inFlightSignals: AbortSignal[] = [];

    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/ai/tts") {
        ttsCalls += 1;
        const sig = init?.signal;
        if (sig) inFlightSignals.push(sig);
        return new Promise<Response>((_resolve, reject) => {
          sig?.addEventListener("abort", () => {
            const abortErr = new Error("Aborted");
            abortErr.name = "AbortError";
            reject(abortErr);
          });
        });
      }

      interviewCalls += 1;
      if (interviewCalls === 1) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              bubbles: ["Halo santai!", "Nama panggilan kamu siapa?"],
              reply: "Halo santai!\n\nNama panggilan kamu siapa?",
              intent: "rapport",
              stage: "profile",
              stageIndex: 1,
              stageLabel: "Profil & Target Peran",
              topicKey: "profile:intro",
              readyToFinalize: false,
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          )
        );
      }

      return Promise.resolve(
        new Response(
          JSON.stringify({
            bubbles: ["Salam kenal, Bima!", "Sekarang lagi fokus ngelamar posisi apa?"],
            reply: "Salam kenal, Bima!\n\nSekarang lagi fokus ngelamar posisi apa?",
            intent: "collect_fact",
            stage: "profile",
            stageIndex: 1,
            stageLabel: "Profil & Target Peran",
            topicKey: "profile:role",
            readyToFinalize: false,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<AiInterviewStudio />);

    // Single-request-per-turn TTS fires 1 fetch for Turn 1
    await waitFor(() => {
      expect(ttsCalls).toBe(1);
    });
    expect(screen.getByTestId("ai-typing-indicator")).toBeInTheDocument();
    expect(screen.queryAllByTestId("assistant-bubble")).toHaveLength(0);

    // Click Mute mid-turn: immediately aborts in-flight fetch, persists mute, reveals ALL bubbles
    const muteBtn = screen.getByTestId("interview-tts-mute-button");
    fireEvent.click(muteBtn);

    expect(inFlightSignals).toHaveLength(1);
    expect(inFlightSignals.every((s) => s.aborted)).toBe(true);
    expect(muteBtn).toHaveAttribute("aria-pressed", "true");
    expect(window.localStorage.getItem(INTERVIEW_TTS_MUTED_STORAGE_KEY)).toBe("true");
    expect(screen.getAllByTestId("assistant-bubble")).toHaveLength(2);
    expect(screen.getByText("Nama panggilan kamu siapa?")).toBeInTheDocument();
    expect(ttsCalls).toBe(1);

    // Send Turn 2 while muted: text reveals cleanly with ZERO new /api/ai/tts requests
    const input = screen.getByLabelText("Balas pertanyaan wawancara AI");
    fireEvent.change(input, { target: { value: "Panggil saja Bima." } });
    fireEvent.click(screen.getByRole("button", { name: "Kirim jawaban" }));

    await waitFor(
      () => {
        expect(screen.getByText(/Sekarang lagi fokus ngelamar posisi apa/i)).toBeInTheDocument();
      },
      { timeout: 3000 }
    );
    expect(ttsCalls).toBe(1);

    // Unmuting does not replay old bubbles
    fireEvent.click(muteBtn);
    expect(muteBtn).toHaveAttribute("aria-pressed", "false");
    expect(ttsCalls).toBe(1);
  });

  it("persists multi-bubble conversation in sessionStorage across remount and shows honest Retry error when API returns 503", async () => {
    setupAudioAndUrlMocks({ autoEndMs: 5 });
    useCvStore.setState({
      document: structuredClone(SAMPLE_CV_DRAFTS[0]!),
      hasHydrated: true,
    });

    let interviewCalls = 0;
    let ttsCalls = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/ai/tts") {
        ttsCalls += 1;
        return makeMockWavResponse();
      }
      interviewCalls += 1;
      if (interviewCalls === 1) {
        return new Response(
          JSON.stringify({
            error:
              "Layanan Wawancara AI sedang tidak tersedia karena konfigurasi GEMINI_API_KEY server belum aktif.",
          }),
          { status: 503, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(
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
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const { unmount } = render(<AiInterviewStudio />);

    // Loading status renders centered without any chat bubble chrome
    const loadingStatus = screen.getByTestId("interview-loading-status");
    expect(loadingStatus).toHaveClass("self-center", "justify-center");
    expect(loadingStatus.className).not.toMatch(/bg-surface|rounded-2xl|\bborder\b/);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/GEMINI_API_KEY/i);
    });
    expect(ttsCalls).toBe(0);

    // Retry succeeds cleanly and reveals both bubbles via 1 unified TTS request
    fireEvent.click(screen.getByRole("button", { name: /Coba Lagi/i }));
    await waitFor(
      () => {
        expect(
          screen.getByText(/Bagian mana dari CV kamu yang ingin kita lengkapi/i)
        ).toBeInTheDocument();
      },
      { timeout: 3000 }
    );
    expect(ttsCalls).toBe(1);

    // Remount restores all bubbles immediately without re-calling /api/ai/interview or /api/ai/tts
    unmount();
    render(<AiInterviewStudio />);
    expect(screen.getAllByTestId("assistant-bubble")).toHaveLength(2);
    expect(
      screen.getByText(/Bagian mana dari CV kamu yang ingin kita lengkapi/i)
    ).toBeInTheDocument();
    expect(interviewCalls).toBe(2);
    expect(ttsCalls).toBe(1);
  });

  it("completes initial auto-start cleanly under React StrictMode double-mount when store is already hydrated", async () => {
    window.localStorage.setItem(INTERVIEW_TTS_MUTED_STORAGE_KEY, "true");
    let abortedCalls = 0;

    const fetchMock = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      const signal = init?.signal;
      return new Promise<Response>((resolve, reject) => {
        const timer = setTimeout(() => {
          resolve(
            new Response(
              JSON.stringify({
                bubbles: [
                  "Halo! Selamat datang di sesi wawancara AksaraCV.",
                  "Boleh kenalan dulu, nama lengkap kamu siapa?",
                ],
                reply:
                  "Halo! Selamat datang di sesi wawancara AksaraCV.\n\nBoleh kenalan dulu, nama lengkap kamu siapa?",
                intent: "rapport",
                stage: "profile",
                stageIndex: 1,
                stageLabel: "Profil & Target Peran",
                topicKey: "profile:intro",
                readyToFinalize: false,
              }),
              { status: 200, headers: { "Content-Type": "application/json" } }
            )
          );
        }, 25);

        signal?.addEventListener("abort", () => {
          abortedCalls += 1;
          clearTimeout(timer);
          const err = new Error("Aborted");
          err.name = "AbortError";
          reject(err);
        });
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <StrictMode>
        <AiInterviewStudio />
      </StrictMode>
    );

    await waitFor(
      () => {
        expect(
          screen.getByText(/Boleh kenalan dulu, nama lengkap kamu siapa/i)
        ).toBeInTheDocument();
      },
      { timeout: 3000 }
    );
    expect(abortedCalls).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByTestId("assistant-bubble")).toHaveLength(2);
  });

  it("supports target page-length selection, selective per-section finalize checkboxes, and progressive SpeechRecognition mic dictation", async () => {
    window.localStorage.setItem(INTERVIEW_TTS_MUTED_STORAGE_KEY, "true");

    // Mock browser webkitSpeechRecognition cleanly
    const recognitionState: { current: MockSpeechRecognition | null } = { current: null };

    class MockSpeechRecognition {
      lang = "";
      continuous = false;
      interimResults = false;
      onresult:
        | ((ev: {
            resultIndex: number;
            results: Array<{ isFinal: boolean; 0: { transcript: string }; length: number }>;
          }) => void)
        | null = null;
      onerror: ((ev: { error?: string }) => void) | null = null;
      onend: (() => void) | null = null;
      start = vi.fn();
      stop = vi.fn(() => {
        this.onend?.();
      });
      abort = vi.fn();
      constructor() {
        recognitionState.current = this;
      }
    }

    (window as unknown as Record<string, unknown>).webkitSpeechRecognition = MockSpeechRecognition;

    const sentPayloads: Array<Record<string, unknown>> = [];
    let callIdx = 0;
    const responses = [
      {
        bubbles: ["Halo! Nama kamu siapa?"],
        reply: "Halo! Nama kamu siapa?",
        intent: "rapport",
        stage: "profile",
        stageIndex: 1,
        stageLabel: "Profil & Target Peran",
        topicKey: "profile:intro",
        readyToFinalize: false,
      },
      {
        bubbles: ["Siap! Ada keahlian lain?"],
        reply: "Siap! Ada keahlian lain?",
        intent: "collect_fact",
        stage: "skills_certs",
        stageIndex: 6,
        stageLabel: "Keahlian & Sertifikasi",
        topicKey: "skills:main",
        readyToFinalize: true,
      },
      {
        summaryMessage: "Draf 2 halaman siap ditinjau.",
        highlights: ["Identitas", "Keahlian"],
        targetJobDescription: "",
        patch: {
          fullName: "Dewi Lestari",
          headline: "Staff Backend Engineer",
          skills: ["Go", "PostgreSQL", "Kubernetes"],
        },
      },
    ];

    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        sentPayloads.push(JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>);
        const payload = responses[callIdx++];
        return new Response(JSON.stringify(payload), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      })
    );

    try {
      render(<AiInterviewStudio />);

      await waitFor(() => {
        expect(screen.getByText(/Halo! Nama kamu siapa/i)).toBeInTheDocument();
      });

      // Switch target page length to 2 Hal. A4
      fireEvent.click(screen.getByRole("button", { name: "2 Hal. A4" }));

      // Use SpeechRecognition mic button to dictate reply
      const micButton = screen.getByTestId("interview-mic-button");
      expect(micButton).toHaveAttribute("aria-pressed", "false");
      fireEvent.click(micButton);
      expect(recognitionState.current).not.toBeNull();
      expect(recognitionState.current?.lang).toBe("en-US");
      expect(recognitionState.current?.start).toHaveBeenCalledTimes(1);

      // Simulate speech recognition final result
      act(() => {
        recognitionState.current?.onresult?.({
          resultIndex: 0,
          results: [
            {
              isFinal: true,
              length: 1,
              0: { transcript: "Nama saya Dewi Lestari, Staff Backend Engineer." },
            },
          ],
        });
      });

      const input = screen.getByLabelText("Balas pertanyaan wawancara AI") as HTMLTextAreaElement;
      await waitFor(() => {
        expect(input.value).toContain("Nama saya Dewi Lestari");
      });

      fireEvent.click(screen.getByRole("button", { name: "Kirim jawaban" }));

      await waitFor(() => {
        expect(screen.getByText(/Siap! Ada keahlian lain/i)).toBeInTheDocument();
      });
      expect(sentPayloads[1]?.targetPageLength).toBe(2);

      // Finalize and selectively uncheck "skills" before applying
      fireEvent.click(screen.getByRole("button", { name: /Selesai & Susun CV/i }));
      await waitFor(() => {
        expect(screen.getByTestId("interview-section-checkbox-skills")).toBeInTheDocument();
      });
      expect(sentPayloads[2]?.targetPageLength).toBe(2);

      const skillsCheckbox = screen.getByTestId("interview-section-checkbox-skills");
      fireEvent.click(skillsCheckbox);
      expect(skillsCheckbox).not.toBeChecked();

      fireEvent.click(screen.getByRole("button", { name: /Terapkan ke Lembar CV/i }));

      expect(useCvStore.getState().document.fullName).toBe("Dewi Lestari");
      // Unchecked section must NOT be applied to the CV document
      expect(useCvStore.getState().document.skills).toEqual([]);
      expect(pushMock).toHaveBeenCalledWith("/");
    } finally {
      delete (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    }
  });

  it("recovers cleanly from browser autoplay block via 1-click Putar suara button with zero extra /api/ai/tts fetches", async () => {
    const createUrlMock = vi.fn().mockReturnValue("blob:blocked-turn-1");
    const revokeUrlMock = vi.fn();
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: createUrlMock,
      revokeObjectURL: revokeUrlMock,
    });

    let playCount = 0;
    const playedSrcs: string[] = [];
    class AutoplayBlockedOnceAudio {
      src = "";
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;
      ontimeupdate: (() => void) | null = null;
      constructor(src: string) {
        this.src = src;
      }
      play = vi.fn(() => {
        playCount += 1;
        playedSrcs.push(this.src);
        if (playCount === 1) {
          const err = new Error("User gesture required");
          err.name = "NotAllowedError";
          return Promise.reject(err);
        }
        setTimeout(() => this.onended?.(), 5);
        return Promise.resolve();
      });
      pause = vi.fn();
    }
    vi.stubGlobal("Audio", AutoplayBlockedOnceAudio);

    let ttsCalls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = typeof input === "string" ? input : input.toString();
        if (url === "/api/ai/tts") {
          ttsCalls += 1;
          return makeMockWavResponse();
        }
        return new Response(
          JSON.stringify({
            bubbles: ["Halo! Siap kita susun CV kamu bareng-bareng?"],
            reply: "Halo! Siap kita susun CV kamu bareng-bareng?",
            intent: "rapport",
            stage: "profile",
            stageIndex: 1,
            stageLabel: "Profil & Target Peran",
            topicKey: "profile:intro",
            readyToFinalize: false,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      })
    );

    render(<AiInterviewStudio />);

    const replayBtn = await screen.findByTestId(
      "interview-replay-audio-button",
      {},
      { timeout: 3000 }
    );
    expect(replayBtn).toHaveTextContent("Putar suara");
    expect(ttsCalls).toBe(1);
    expect(revokeUrlMock).not.toHaveBeenCalledWith("blob:blocked-turn-1");

    // Clicking "Putar suara" replays the preserved blob URL with 0 extra TTS calls
    fireEvent.click(replayBtn);
    await waitFor(() => {
      expect(playCount).toBe(2);
    });
    expect(ttsCalls).toBe(1);
    expect(playedSrcs).toEqual(["blob:blocked-turn-1", "blob:blocked-turn-1"]);
  });
});
