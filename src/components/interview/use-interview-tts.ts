"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

export const INTERVIEW_TTS_MUTED_STORAGE_KEY = "aksara-cv:interview-tts-muted-v1";

const muteListeners = new Set<() => void>();

export function readTtsMutedSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(INTERVIEW_TTS_MUTED_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function writeTtsMutedPreference(muted: boolean): void {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(INTERVIEW_TTS_MUTED_STORAGE_KEY, muted ? "true" : "false");
    } catch {
      // Ignore storage quota/privacy mode errors
    }
  }
  for (const listener of muteListeners) {
    listener();
  }
}

/**
 * Clears the stored mute preference back to default (unmuted) for deterministic tests.
 */
export function resetTtsMutedPreference(): void {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(INTERVIEW_TTS_MUTED_STORAGE_KEY);
    } catch {
      // Ignore storage cleanup errors
    }
  }
  for (const listener of muteListeners) {
    listener();
  }
}

function subscribeTtsMuted(listener: () => void): () => void {
  muteListeners.add(listener);
  if (typeof window === "undefined") {
    return () => {
      muteListeners.delete(listener);
    };
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === INTERVIEW_TTS_MUTED_STORAGE_KEY) {
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    muteListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function safeRevokeObjectUrl(url: string | null): void {
  if (!url || typeof URL === "undefined" || typeof URL.revokeObjectURL !== "function") return;
  try {
    URL.revokeObjectURL(url);
  } catch {
    // Ignore revoke errors
  }
}

export type FetchBubbleAudioResult =
  { status: "ok"; url: string } | { status: "muted" | "aborted" | "rate_limited" | "error" };

export type PlayAudioResult = "ended" | "stopped" | "autoplay_blocked" | "error";

/**
 * Manages Gemini 3.8 Flash TTS audio synthesis and playback for /wawancara.
 * Stays unmuted by default, supports concurrent per-turn prefetching via a shared sequence
 * AbortController, activates a session cooldown when upstream returns HTTP 429 quota limits,
 * and enforces a hard service disconnect when muted (zero /api/ai/tts calls).
 */
export function useInterviewTts() {
  const isMuted = useSyncExternalStore(subscribeTtsMuted, readTtsMutedSnapshot, () => false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isQuotaLimited, setIsQuotaLimited] = useState(false);

  const generationRef = useRef(0);
  const quotaLimitedRef = useRef(false);
  const sequenceAbortRef = useRef<AbortController | null>(null);
  const pendingObjectUrlsRef = useRef<Set<string>>(new Set());
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeObjectUrlRef = useRef<string | null>(null);
  const resolvePlaybackRef = useRef<((result: PlayAudioResult) => void) | null>(null);

  const cleanupActiveAudio = useCallback((result: PlayAudioResult) => {
    const audio = activeAudioRef.current;
    activeAudioRef.current = null;
    if (audio) {
      audio.onended = null;
      audio.onerror = null;
      try {
        audio.pause();
        audio.src = "";
      } catch {
        // Ignore audio teardown errors in headless/jsdom environments
      }
      setIsSpeaking(false);
    }

    const url = activeObjectUrlRef.current;
    activeObjectUrlRef.current = null;
    safeRevokeObjectUrl(url);

    const resolve = resolvePlaybackRef.current;
    resolvePlaybackRef.current = null;
    resolve?.(result);
  }, []);

  const stopPlayback = useCallback(() => {
    generationRef.current += 1;

    const controller = sequenceAbortRef.current;
    sequenceAbortRef.current = null;
    if (controller) {
      try {
        controller.abort();
      } catch {
        // Ignore abort errors
      }
    }

    for (const pendingUrl of pendingObjectUrlsRef.current) {
      safeRevokeObjectUrl(pendingUrl);
    }
    pendingObjectUrlsRef.current.clear();

    cleanupActiveAudio("stopped");
  }, [cleanupActiveAudio]);

  const beginSequence = useCallback((): number => {
    stopPlayback();
    sequenceAbortRef.current = new AbortController();
    return generationRef.current;
  }, [stopPlayback]);

  const isGenerationCurrent = useCallback((generation: number): boolean => {
    return generationRef.current === generation;
  }, []);

  const resetQuotaCooldown = useCallback(() => {
    quotaLimitedRef.current = false;
    setIsQuotaLimited(false);
  }, []);

  const toggleMute = useCallback(
    (onMuted?: () => void): boolean => {
      const nextMuted = !readTtsMutedSnapshot();
      writeTtsMutedPreference(nextMuted);
      if (nextMuted) {
        stopPlayback();
        onMuted?.();
      } else {
        // Explicit user unmute clears any earlier session quota cooldown so voice can retry
        quotaLimitedRef.current = false;
        setIsQuotaLimited(false);
      }
      return nextMuted;
    },
    [stopPlayback]
  );

  const fetchBubbleAudio = useCallback(
    async (text: string, generation: number): Promise<FetchBubbleAudioResult> => {
      const trimmed = text.trim();
      if (!trimmed || readTtsMutedSnapshot()) {
        return { status: "muted" };
      }
      if (quotaLimitedRef.current) {
        return { status: "rate_limited" };
      }
      if (generationRef.current !== generation) {
        return { status: "aborted" };
      }

      // Share the sequence AbortController so all concurrent bubble prefetches abort together on Mute
      if (!sequenceAbortRef.current) {
        sequenceAbortRef.current = new AbortController();
      }
      const signal = sequenceAbortRef.current.signal;

      try {
        const response = await fetch("/api/ai/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: trimmed }),
          signal,
        });

        if (readTtsMutedSnapshot()) {
          return { status: "muted" };
        }
        if (generationRef.current !== generation) {
          return { status: "aborted" };
        }
        if (response.status === 429) {
          quotaLimitedRef.current = true;
          setIsQuotaLimited(true);
          return { status: "rate_limited" };
        }
        if (!response.ok) {
          return { status: "error" };
        }

        const blob = await response.blob();
        if (readTtsMutedSnapshot()) {
          return { status: "muted" };
        }
        if (generationRef.current !== generation) {
          return { status: "aborted" };
        }
        if (
          blob.size === 0 ||
          typeof URL === "undefined" ||
          typeof URL.createObjectURL !== "function"
        ) {
          return { status: "error" };
        }

        const url = URL.createObjectURL(blob);
        pendingObjectUrlsRef.current.add(url);
        return { status: "ok", url };
      } catch (error) {
        if (readTtsMutedSnapshot()) {
          return { status: "muted" };
        }
        if (
          generationRef.current !== generation ||
          (error instanceof Error && error.name === "AbortError")
        ) {
          return { status: "aborted" };
        }
        return { status: "error" };
      }
    },
    []
  );

  const playAudioUrl = useCallback(
    async (url: string, generation: number): Promise<PlayAudioResult> => {
      // Transfer ownership from pending prefetch pool to active audio lifecycle
      pendingObjectUrlsRef.current.delete(url);

      if (readTtsMutedSnapshot() || generationRef.current !== generation) {
        safeRevokeObjectUrl(url);
        return "stopped";
      }

      if (typeof Audio === "undefined") {
        safeRevokeObjectUrl(url);
        return "error";
      }

      cleanupActiveAudio("stopped");

      return new Promise<PlayAudioResult>((resolve) => {
        const audio = new Audio(url);
        activeAudioRef.current = audio;
        activeObjectUrlRef.current = url;
        resolvePlaybackRef.current = resolve;

        audio.onended = () => cleanupActiveAudio("ended");
        audio.onerror = () => cleanupActiveAudio("error");

        setIsSpeaking(true);

        const playPromise = audio.play();
        if (playPromise && typeof playPromise.then === "function") {
          playPromise.catch((err: unknown) => {
            const isAutoplayBlocked = err instanceof Error && err.name === "NotAllowedError";
            cleanupActiveAudio(isAutoplayBlocked ? "autoplay_blocked" : "error");
          });
        }
      });
    },
    [cleanupActiveAudio]
  );

  // Stop playback, abort all prefetches, and revoke any unused blob URLs when leaving /wawancara
  useEffect(() => {
    return () => {
      stopPlayback();
    };
  }, [stopPlayback]);

  return {
    isMuted,
    isSpeaking,
    isQuotaLimited,
    toggleMute,
    resetQuotaCooldown,
    beginSequence,
    stopPlayback,
    isGenerationCurrent,
    fetchBubbleAudio,
    playAudioUrl,
  };
}
