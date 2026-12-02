"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

export const INTERVIEW_TTS_MUTED_STORAGE_KEY = "aksara-cv:interview-tts-muted-v1";
const DEFAULT_QUOTA_COOLDOWN_SECONDS = 30;
const MIN_QUOTA_COOLDOWN_SECONDS = 5;
const MAX_QUOTA_COOLDOWN_SECONDS = 60;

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

function parseRetryAfterSeconds(headerValue: string | null): number {
  if (!headerValue) return DEFAULT_QUOTA_COOLDOWN_SECONDS;
  const parsed = Number(headerValue.trim());
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_QUOTA_COOLDOWN_SECONDS;
  return Math.min(
    MAX_QUOTA_COOLDOWN_SECONDS,
    Math.max(MIN_QUOTA_COOLDOWN_SECONDS, Math.ceil(parsed))
  );
}

export type FetchBubbleAudioResult =
  { status: "ok"; url: string } | { status: "muted" | "aborted" | "rate_limited" | "error" };

export type PlayAudioResult = "ended" | "stopped" | "autoplay_blocked" | "error";

export interface PlayAudioOptions {
  /** Keeps the synthesized blob URL alive in the pending pool when browser autoplay rejects playback. */
  preserveOnAutoplayBlocked?: boolean;
  /** Invoked as playback progresses with valid numeric currentTime and duration in seconds. */
  onProgress?: (currentTimeSec: number, durationSec: number) => void;
}

/**
 * Manages Gemini 3.8 Flash TTS audio synthesis and playback for /wawancara.
 * Stays unmuted by default, supports single-turn audio synthesis with synchronized progress callbacks,
 * activates a timed auto-recovering cooldown on HTTP 429 quota limits (respecting `Retry-After`),
 * preserves audio for 1-click replay when browser autoplay is blocked, and enforces a hard service
 * disconnect when muted (zero /api/ai/tts calls).
 */
export function useInterviewTts() {
  const isMuted = useSyncExternalStore(subscribeTtsMuted, readTtsMutedSnapshot, () => false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isQuotaLimited, setIsQuotaLimited] = useState(false);

  const generationRef = useRef(0);
  const cooldownUntilRef = useRef(0);
  const cooldownTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sequenceAbortRef = useRef<AbortController | null>(null);
  const pendingObjectUrlsRef = useRef<Set<string>>(new Set());
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeObjectUrlRef = useRef<string | null>(null);
  const preservedAutoplayUrlRef = useRef<string | null>(null);
  const resolvePlaybackRef = useRef<((result: PlayAudioResult) => void) | null>(null);

  const clearCooldownTimer = useCallback(() => {
    if (cooldownTimerRef.current !== null) {
      clearTimeout(cooldownTimerRef.current);
      cooldownTimerRef.current = null;
    }
  }, []);

  const resetQuotaCooldown = useCallback(() => {
    clearCooldownTimer();
    cooldownUntilRef.current = 0;
    setIsQuotaLimited(false);
  }, [clearCooldownTimer]);

  const activateQuotaCooldown = useCallback(
    (retryAfterSeconds: number) => {
      clearCooldownTimer();
      const durationMs = retryAfterSeconds * 1000;
      cooldownUntilRef.current = Date.now() + durationMs;
      setIsQuotaLimited(true);
      cooldownTimerRef.current = setTimeout(() => {
        cooldownTimerRef.current = null;
        if (Date.now() >= cooldownUntilRef.current) {
          cooldownUntilRef.current = 0;
          setIsQuotaLimited(false);
        }
      }, durationMs);
    },
    [clearCooldownTimer]
  );

  const isQuotaCooldownActive = useCallback((): boolean => {
    if (cooldownUntilRef.current <= 0) return false;
    if (Date.now() >= cooldownUntilRef.current) {
      clearCooldownTimer();
      cooldownUntilRef.current = 0;
      setIsQuotaLimited(false);
      return false;
    }
    return true;
  }, [clearCooldownTimer]);

  const cleanupActiveAudio = useCallback(
    (result: PlayAudioResult, options?: { keepObjectUrl?: boolean }) => {
      const audio = activeAudioRef.current;
      activeAudioRef.current = null;
      if (audio) {
        audio.onended = null;
        audio.onerror = null;
        audio.ontimeupdate = null;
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
      if (url) {
        if (options?.keepObjectUrl) {
          if (preservedAutoplayUrlRef.current && preservedAutoplayUrlRef.current !== url) {
            safeRevokeObjectUrl(preservedAutoplayUrlRef.current);
          }
          preservedAutoplayUrlRef.current = url;
        } else {
          safeRevokeObjectUrl(url);
        }
      }

      const resolve = resolvePlaybackRef.current;
      resolvePlaybackRef.current = null;
      resolve?.(result);
    },
    []
  );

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

    if (preservedAutoplayUrlRef.current) {
      safeRevokeObjectUrl(preservedAutoplayUrlRef.current);
      preservedAutoplayUrlRef.current = null;
    }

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

  const toggleMute = useCallback(
    (onMuted?: () => void): boolean => {
      const nextMuted = !readTtsMutedSnapshot();
      writeTtsMutedPreference(nextMuted);
      if (nextMuted) {
        stopPlayback();
        onMuted?.();
      } else {
        // Explicit user unmute clears any active quota cooldown immediately so voice can retry
        resetQuotaCooldown();
      }
      return nextMuted;
    },
    [resetQuotaCooldown, stopPlayback]
  );

  const fetchBubbleAudio = useCallback(
    async (text: string, generation: number): Promise<FetchBubbleAudioResult> => {
      const trimmed = text.trim();
      if (!trimmed || readTtsMutedSnapshot()) {
        return { status: "muted" };
      }
      if (isQuotaCooldownActive()) {
        return { status: "rate_limited" };
      }
      if (generationRef.current !== generation) {
        return { status: "aborted" };
      }

      // Share the sequence AbortController so in-flight synthesis aborts cleanly on Mute or new turn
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
          const retryAfterSeconds = parseRetryAfterSeconds(response.headers.get("Retry-After"));
          activateQuotaCooldown(retryAfterSeconds);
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
    [activateQuotaCooldown, isQuotaCooldownActive]
  );

  const playAudioUrl = useCallback(
    async (
      url: string,
      generation: number,
      options?: PlayAudioOptions
    ): Promise<PlayAudioResult> => {
      // Transfer ownership from pending pool to active audio lifecycle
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
        if (options?.onProgress) {
          const onProgress = options.onProgress;
          audio.ontimeupdate = () => {
            if (Number.isFinite(audio.duration) && audio.duration > 0) {
              onProgress(audio.currentTime, audio.duration);
            }
          };
        }

        setIsSpeaking(true);

        const playPromise = audio.play();
        if (playPromise && typeof playPromise.then === "function") {
          playPromise.catch((err: unknown) => {
            const isAutoplayBlocked = err instanceof Error && err.name === "NotAllowedError";
            cleanupActiveAudio(isAutoplayBlocked ? "autoplay_blocked" : "error", {
              keepObjectUrl: Boolean(isAutoplayBlocked && options?.preserveOnAutoplayBlocked),
            });
          });
        }
      });
    },
    [cleanupActiveAudio]
  );

  const playPreservedAudio = useCallback(async (): Promise<PlayAudioResult | null> => {
    const preservedUrl = preservedAutoplayUrlRef.current;
    if (!preservedUrl) return null;
    preservedAutoplayUrlRef.current = null;
    resetQuotaCooldown();
    const generation = beginSequence();
    return playAudioUrl(preservedUrl, generation);
  }, [beginSequence, playAudioUrl, resetQuotaCooldown]);

  // Stop playback, clear timers, abort fetches, and revoke unused blob URLs when leaving /wawancara
  useEffect(() => {
    return () => {
      clearCooldownTimer();
      stopPlayback();
    };
  }, [clearCooldownTimer, stopPlayback]);

  return {
    isMuted,
    isSpeaking,
    isQuotaLimited,
    isQuotaCooldownActive,
    toggleMute,
    resetQuotaCooldown,
    beginSequence,
    stopPlayback,
    isGenerationCurrent,
    fetchBubbleAudio,
    playAudioUrl,
    playPreservedAudio,
  };
}
