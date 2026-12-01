import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  INTERVIEW_TTS_MUTED_STORAGE_KEY,
  resetTtsMutedPreference,
  useInterviewTts,
  writeTtsMutedPreference,
} from "./use-interview-tts";

describe("useInterviewTts (hard-disconnect mute & token saving)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetTtsMutedPreference();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("defaults to unmuted and fires zero /api/ai/tts requests when muted (token-saving disconnect)", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useInterviewTts());
    expect(result.current.isMuted).toBe(false);

    act(() => {
      result.current.toggleMute();
    });

    expect(result.current.isMuted).toBe(true);
    expect(window.localStorage.getItem(INTERVIEW_TTS_MUTED_STORAGE_KEY)).toBe("true");

    const gen = result.current.beginSequence();
    const audioRes = await result.current.fetchBubbleAudio("Halo! Nama kamu siapa?", gen);

    expect(audioRes).toEqual({ status: "muted" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("immediately aborts in-flight /api/ai/tts fetch and stops active audio when muted mid-turn", async () => {
    let capturedSignal: AbortSignal | undefined;
    const fetchMock = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      capturedSignal = init?.signal ?? undefined;
      return new Promise<Response>((_resolve, reject) => {
        capturedSignal?.addEventListener("abort", () => {
          const abortErr = new Error("Aborted");
          abortErr.name = "AbortError";
          reject(abortErr);
        });
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useInterviewTts());
    const gen = result.current.beginSequence();
    const pendingFetch = result.current.fetchBubbleAudio("Sedang diproses...", gen);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(capturedSignal?.aborted).toBe(false);

    const onMutedSpy = vi.fn();
    act(() => {
      result.current.toggleMute(onMutedSpy);
    });

    expect(capturedSignal?.aborted).toBe(true);
    expect(onMutedSpy).toHaveBeenCalledTimes(1);
    await expect(pendingFetch).resolves.toEqual({ status: "muted" });
  });

  it("plays fetched WAV blob and revokes object URL cleanly when ended or stopped", async () => {
    const createUrlMock = vi.fn().mockReturnValue("blob:mock-wav-1");
    const revokeUrlMock = vi.fn();
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: createUrlMock,
      revokeObjectURL: revokeUrlMock,
    });

    const pauseMock = vi.fn();
    let createdAudioInstance: { onended: (() => void) | null } | null = null;
    const captureAudio = (instance: { onended: (() => void) | null }) => {
      createdAudioInstance = instance;
    };
    class MockAudio {
      src = "";
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(src: string) {
        this.src = src;
        captureAudio(this);
      }
      play = vi.fn().mockResolvedValue(undefined);
      pause = pauseMock;
    }
    vi.stubGlobal("Audio", MockAudio);

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(new Uint8Array([82, 73, 70, 70]), {
          status: 200,
          headers: { "Content-Type": "audio/wav" },
        })
      )
    );

    const { result } = renderHook(() => useInterviewTts());
    const gen = result.current.beginSequence();
    const fetched = await result.current.fetchBubbleAudio("Salam kenal, Bima!", gen);
    expect(fetched).toEqual({ status: "ok", url: "blob:mock-wav-1" });

    if (fetched.status !== "ok") throw new Error("Expected ok audio url");
    let playOutcome: string | null = null;
    let playPromise!: Promise<void>;
    act(() => {
      playPromise = result.current.playAudioUrl(fetched.url, gen).then((res) => {
        playOutcome = res;
      });
    });

    act(() => {
      createdAudioInstance?.onended?.();
    });
    await playPromise;

    expect(playOutcome).toBe("ended");
    expect(revokeUrlMock).toHaveBeenCalledWith("blob:mock-wav-1");

    // Restoring muted preference across hook remount
    act(() => {
      writeTtsMutedPreference(true);
    });
    const { result: remounted } = renderHook(() => useInterviewTts());
    expect(remounted.current.isMuted).toBe(true);
  });

  it("aborts all concurrent prefetched TTS fetches and revokes unused pending blob URLs together on mute", async () => {
    const createUrlMock = vi.fn().mockReturnValue("blob:prefetched-1");
    const revokeUrlMock = vi.fn();
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: createUrlMock,
      revokeObjectURL: revokeUrlMock,
    });

    const capturedSignals: AbortSignal[] = [];
    let callNum = 0;
    const fetchMock = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      callNum += 1;
      const sig = init?.signal;
      if (sig) capturedSignals.push(sig);
      // Bubble 1 finishes quickly (creating a pending blob URL); Bubbles 2 & 3 remain in-flight
      if (callNum === 1) {
        return Promise.resolve(
          new Response(new Uint8Array([82, 73, 70, 70]), {
            status: 200,
            headers: { "Content-Type": "audio/wav" },
          })
        );
      }
      return new Promise<Response>((_resolve, reject) => {
        sig?.addEventListener("abort", () => {
          const abortErr = new Error("Aborted");
          abortErr.name = "AbortError";
          reject(abortErr);
        });
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useInterviewTts());
    const gen = result.current.beginSequence();
    const p1 = result.current.fetchBubbleAudio("Bubble 1", gen);
    const p2 = result.current.fetchBubbleAudio("Bubble 2", gen);
    const p3 = result.current.fetchBubbleAudio("Bubble 3", gen);

    await expect(p1).resolves.toEqual({ status: "ok", url: "blob:prefetched-1" });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(capturedSignals).toHaveLength(3);
    expect(capturedSignals.every((s) => !s.aborted)).toBe(true);

    act(() => {
      result.current.toggleMute();
    });

    expect(capturedSignals.every((s) => s.aborted)).toBe(true);
    expect(revokeUrlMock).toHaveBeenCalledWith("blob:prefetched-1");
    await expect(p2).resolves.toEqual({ status: "muted" });
    await expect(p3).resolves.toEqual({ status: "muted" });
  });

  it("activates session cooldown on HTTP 429 so subsequent turns skip /api/ai/tts until reset or explicit unmute", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ error: "Kuota tercapai" }), { status: 429 })
      );
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useInterviewTts());
    expect(result.current.isMuted).toBe(false);
    expect(result.current.isQuotaLimited).toBe(false);

    const gen1 = result.current.beginSequence();
    let res1: unknown;
    await act(async () => {
      res1 = await result.current.fetchBubbleAudio("Bubble pertama", gen1);
    });
    expect(res1).toEqual({ status: "rate_limited" });
    expect(result.current.isQuotaLimited).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Subsequent turn must skip /api/ai/tts completely (0 extra fetches) while keeping mute preference unmuted
    const gen2 = result.current.beginSequence();
    const res2 = await result.current.fetchBubbleAudio("Bubble kedua", gen2);
    expect(res2).toEqual({ status: "rate_limited" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.current.isMuted).toBe(false);

    // Explicitly resetting quota cooldown allows voice requests again
    act(() => {
      result.current.resetQuotaCooldown();
    });
    expect(result.current.isQuotaLimited).toBe(false);
  });
});
