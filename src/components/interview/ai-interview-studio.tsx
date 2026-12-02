"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  FastForward,
  Loader2,
  Mic,
  MicOff,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  filterInterviewPatchBySections,
  getMessageBubbles,
  INTERVIEW_STAGES,
  INTERVIEW_TURN_INTENTS,
  MAX_BUBBLES_PER_TURN,
  MAX_INTERVIEW_MESSAGES,
  mergeInterviewPatchIntoCv,
  summarizeInterviewPatch,
  type InterviewFinalizeResponse,
  type InterviewMessage,
  type InterviewPatchSectionKey,
  type InterviewStageKey,
  type InterviewTargetPageLength,
  type InterviewTurnIntent,
  type InterviewTurnResponse,
} from "@/lib/ai-interview";
import { evaluateAtsScore, getAtsScoreVariant } from "@/lib/ats-scorer";
import { useCvStore } from "@/store/cv-store";
import { readTtsMutedSnapshot, useInterviewTts } from "./use-interview-tts";

const INTERVIEW_SESSION_STORAGE_KEY = "aksara-cv:interview-session-v1";

interface BrowserSpeechRecognitionAlternative {
  readonly transcript: string;
}

interface BrowserSpeechRecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  readonly [index: number]: BrowserSpeechRecognitionAlternative | undefined;
}

interface BrowserSpeechRecognitionResultList {
  readonly length: number;
  readonly [index: number]: BrowserSpeechRecognitionResult | undefined;
}

interface BrowserSpeechRecognitionEvent {
  readonly resultIndex: number;
  readonly results: BrowserSpeechRecognitionResultList;
}

interface BrowserSpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type BrowserSpeechRecognitionConstructor = new () => BrowserSpeechRecognitionInstance;

function getSpeechRecognitionConstructor(): BrowserSpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as Window & {
    SpeechRecognition?: BrowserSpeechRecognitionConstructor;
    webkitSpeechRecognition?: BrowserSpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

const noopSubscribe = () => () => {};

interface InterviewSessionState {
  messages: InterviewMessage[];
  stage: InterviewStageKey;
  stageIndex: number;
  stageLabel: string;
  readyToFinalize: boolean;
  lastIntent: InterviewTurnIntent;
  currentTopicKey: string;
  currentTopicProbeCount: number;
  targetPageLength: InterviewTargetPageLength;
  draftResult: InterviewFinalizeResponse | null;
}

const EMPTY_SESSION: InterviewSessionState = {
  messages: [],
  stage: "profile",
  stageIndex: 1,
  stageLabel: INTERVIEW_STAGES[0]!.label,
  readyToFinalize: false,
  lastIntent: "rapport",
  currentTopicKey: "profile:intro",
  currentTopicProbeCount: 0,
  targetPageLength: 1,
  draftResult: null,
};

type RetryAction =
  | { type: "start" }
  | {
      type: "chat";
      messages: InterviewMessage[];
      skipCurrentTopic: boolean;
      currentTopicKey: string;
      currentTopicProbeCount: number;
    }
  | { type: "finalize"; messages: InterviewMessage[] };

interface BubbleRevealState {
  messageIndex: number;
  visibleCount: number;
  mode: "text" | "tts";
  isWaitingNextBubble: boolean;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function computeBubbleDelayMs(bubbleText: string): number {
  return Math.min(900, Math.max(450, bubbleText.length * 18));
}

function computeNextProbeCount(params: {
  prevStage: InterviewStageKey;
  nextStage: InterviewStageKey;
  prevTopicKey: string;
  nextTopicKey: string;
  intent: InterviewTurnIntent;
  prevCount: number;
  skipped: boolean;
}): number {
  if (params.skipped || params.intent !== "probe_deeper") {
    return 0;
  }
  const switchedTopic =
    params.nextStage !== params.prevStage ||
    (Boolean(params.nextTopicKey) &&
      Boolean(params.prevTopicKey) &&
      params.nextTopicKey !== params.prevTopicKey);
  return switchedTopic ? 1 : params.prevCount + 1;
}

function extractResponseBubbles(payload: Partial<InterviewTurnResponse>): string[] {
  if (Array.isArray(payload.bubbles)) {
    const cleaned = payload.bubbles
      .filter((b): b is string => typeof b === "string")
      .map((b) => b.trim())
      .filter((b) => b.length > 0)
      .slice(0, MAX_BUBBLES_PER_TURN);
    if (cleaned.length > 0) return cleaned;
  }
  if (typeof payload.reply === "string" && payload.reply.trim().length > 0) {
    return [payload.reply.trim()];
  }
  return [];
}

const sessionListeners = new Set<() => void>();
let cachedRawSession: string | null = null;
let cachedParsedSession: InterviewSessionState = EMPTY_SESSION;

function readInterviewSessionSnapshot(): InterviewSessionState {
  if (typeof window === "undefined") return EMPTY_SESSION;
  try {
    const raw = window.sessionStorage.getItem(INTERVIEW_SESSION_STORAGE_KEY);
    if (!raw) {
      cachedRawSession = null;
      cachedParsedSession = EMPTY_SESSION;
      return EMPTY_SESSION;
    }
    if (raw === cachedRawSession) {
      return cachedParsedSession;
    }
    const parsed = JSON.parse(raw) as Partial<InterviewSessionState>;
    if (!parsed || !Array.isArray(parsed.messages)) {
      cachedRawSession = raw;
      cachedParsedSession = EMPTY_SESSION;
      return EMPTY_SESSION;
    }
    const parsedIntent =
      typeof parsed.lastIntent === "string" &&
      INTERVIEW_TURN_INTENTS.includes(parsed.lastIntent as InterviewTurnIntent)
        ? (parsed.lastIntent as InterviewTurnIntent)
        : "rapport";
    cachedRawSession = raw;
    cachedParsedSession = {
      messages: parsed.messages
        .filter(
          (m): m is InterviewMessage =>
            Boolean(m) &&
            (m.role === "assistant" || m.role === "user") &&
            typeof m.content === "string" &&
            m.content.trim().length > 0
        )
        .map((m) => {
          if (m.role === "assistant" && Array.isArray(m.bubbles)) {
            const validBubbles = m.bubbles
              .filter((b): b is string => typeof b === "string" && b.trim().length > 0)
              .map((b) => b.trim())
              .slice(0, MAX_BUBBLES_PER_TURN);
            return validBubbles.length > 0
              ? { role: m.role, content: m.content, bubbles: validBubbles }
              : { role: m.role, content: m.content };
          }
          return { role: m.role, content: m.content };
        }),
      stage: parsed.stage ?? "profile",
      stageIndex: typeof parsed.stageIndex === "number" ? parsed.stageIndex : 1,
      stageLabel:
        typeof parsed.stageLabel === "string" && parsed.stageLabel
          ? parsed.stageLabel
          : INTERVIEW_STAGES[0]!.label,
      readyToFinalize: Boolean(parsed.readyToFinalize),
      lastIntent: parsedIntent,
      currentTopicKey:
        typeof parsed.currentTopicKey === "string" && parsed.currentTopicKey.trim().length > 0
          ? parsed.currentTopicKey.trim()
          : `${parsed.stage ?? "profile"}:intro`,
      currentTopicProbeCount:
        typeof parsed.currentTopicProbeCount === "number" && parsed.currentTopicProbeCount >= 0
          ? parsed.currentTopicProbeCount
          : 0,
      targetPageLength: parsed.targetPageLength === 2 ? 2 : 1,
      draftResult: parsed.draftResult ?? null,
    };
    return cachedParsedSession;
  } catch {
    return EMPTY_SESSION;
  }
}

function writeInterviewSession(next: InterviewSessionState): void {
  if (typeof window !== "undefined") {
    try {
      const serialized = JSON.stringify(next);
      window.sessionStorage.setItem(INTERVIEW_SESSION_STORAGE_KEY, serialized);
      cachedRawSession = serialized;
      cachedParsedSession = next;
    } catch {
      cachedParsedSession = next;
    }
  }
  for (const listener of sessionListeners) {
    listener();
  }
}

export function clearInterviewSession(): void {
  cachedRawSession = null;
  cachedParsedSession = EMPTY_SESSION;
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.removeItem(INTERVIEW_SESSION_STORAGE_KEY);
    } catch {
      // Ignore storage cleanup errors
    }
  }
  for (const listener of sessionListeners) {
    listener();
  }
}

function subscribeInterviewSession(listener: () => void): () => void {
  sessionListeners.add(listener);
  return () => {
    sessionListeners.delete(listener);
  };
}

/**
 * Distraction-free full-viewport conversational AI Interview studio (/wawancara).
 * Reads the user's current CvDocument from Zustand/IndexedDB, asks one adaptive question at a time,
 * persists session state in sessionStorage, and applies a non-destructive Undo-able patch at the end.
 */
export function AiInterviewStudio() {
  const router = useRouter();
  const cvDoc = useCvStore((s) => s.document);
  const jobDescription = useCvStore((s) => s.jobDescription);
  const hasHydrated = useCvStore((s) => s.hasHydrated);
  const updateDocument = useCvStore((s) => s.updateDocument);
  const setJobDescription = useCvStore((s) => s.setJobDescription);

  const session = useSyncExternalStore(
    subscribeInterviewSession,
    readInterviewSessionSnapshot,
    () => EMPTY_SESSION
  );

  const [inputText, setInputText] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [deselectedSections, setDeselectedSections] = useState<Set<InterviewPatchSectionKey>>(
    () => new Set()
  );
  const [loadingMode, setLoadingMode] = useState<"turn" | "finalize" | null>(null);
  const [revealState, setRevealState] = useState<BubbleRevealState | null>(null);
  const [autoplayBlockedTurn, setAutoplayBlockedTurn] = useState<number | null>(null);
  const [replayingTurn, setReplayingTurn] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastFailedAction, setLastFailedAction] = useState<RetryAction | null>(null);
  const [hydrationFallbackReady, setHydrationFallbackReady] = useState(false);
  const hydrationReady =
    hasHydrated || Boolean(useCvStore.persist?.hasHydrated?.()) || hydrationFallbackReady;

  const isSpeechSupported = useSyncExternalStore(
    noopSubscribe,
    () => getSpeechRecognitionConstructor() !== null,
    () => false
  );

  const {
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
  } = useInterviewTts();

  const startedOnceRef = useRef(false);
  const activeRequestAbortRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognitionInstance | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const stopDictation = useCallback((abort = false) => {
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    if (recognition) {
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      try {
        if (abort) {
          recognition.abort();
        } else {
          recognition.stop();
        }
      } catch {
        // Ignore browser SpeechRecognition teardown errors
      }
    }
    setIsListening(false);
    setInterimTranscript("");
  }, []);

  const abortActiveInterviewRequest = useCallback(() => {
    const controller = activeRequestAbortRef.current;
    activeRequestAbortRef.current = null;
    if (controller) {
      try {
        controller.abort();
      } catch {
        // Ignore abort cleanup errors
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      stopDictation(true);
      abortActiveInterviewRequest();
    };
  }, [abortActiveInterviewRequest, stopDictation]);

  const isInitialStarting = session.messages.length === 0 && !errorMessage;
  const isLoading = loadingMode !== null || isInitialStarting;
  const isRevealingBubbles = revealState !== null;
  const isBusy = isLoading || isRevealingBubbles;
  const hasUserReply = session.messages.some((m) => m.role === "user");
  const reachedTurnLimit = session.messages.length >= MAX_INTERVIEW_MESSAGES;
  const isComposerDisabled = isBusy || reachedTurnLimit || session.draftResult !== null;
  const lastMessageRole = session.messages[session.messages.length - 1]?.role ?? null;

  // Ensure Zustand IndexedDB hydration completes before sending CV context to Gemini
  useEffect(() => {
    if (hydrationReady) return;
    const fallbackTimer = window.setTimeout(() => setHydrationFallbackReady(true), 250);
    return () => window.clearTimeout(fallbackTimer);
  }, [hydrationReady]);

  const scrollToLatest = useCallback(() => {
    messagesEndRef.current?.scrollIntoView?.({ behavior: "smooth", block: "end" });
  }, []);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      scrollToLatest();
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [
    session.messages.length,
    session.draftResult,
    isLoading,
    revealState?.visibleCount,
    revealState?.isWaitingNextBubble,
    errorMessage,
    scrollToLatest,
  ]);

  // Text-only staggered multi-bubble reveal (used when muted or falling back from audio)
  useEffect(() => {
    if (!revealState || revealState.mode !== "text") return;
    const msg = session.messages[revealState.messageIndex];
    if (!msg) return;
    const bubbles = getMessageBubbles(msg);
    if (revealState.visibleCount >= bubbles.length) return;

    const nextBubble = bubbles[revealState.visibleCount] ?? "";
    const delayMs = computeBubbleDelayMs(nextBubble);
    const timer = window.setTimeout(() => {
      setRevealState((current) => {
        if (
          !current ||
          current.mode !== "text" ||
          current.messageIndex !== revealState.messageIndex
        ) {
          return current;
        }
        const nextCount = current.visibleCount + 1;
        return nextCount >= bubbles.length ? null : { ...current, visibleCount: nextCount };
      });
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [revealState, session.messages]);

  /**
   * Synchronizes multi-bubble reveal with a single unified Gemini 3.8 Flash TTS request per turn
   * (eliminating concurrent 429 RPM bursts, cutting TTS quota usage by ~60–67%, and preserving
   * smooth natural prosody), or bypasses TTS completely (0 calls) when muted or cooling down.
   */
  const orchestrateBubbleReveal = useCallback(
    async (messageIndex: number, bubbles: string[]) => {
      if (bubbles.length === 0) return;
      setAutoplayBlockedTurn(null);
      setReplayingTurn(null);

      const revealByTextPacing = (initialVisible: number) => {
        if (initialVisible >= bubbles.length || prefersReducedMotion()) {
          setRevealState(null);
          return;
        }
        setRevealState({
          messageIndex,
          visibleCount: initialVisible,
          mode: "text",
          isWaitingNextBubble: true,
        });
      };

      // Hard-disconnect token-saving path (when muted) or temporary timed 429 cooldown
      if (readTtsMutedSnapshot() || isQuotaCooldownActive()) {
        revealByTextPacing(1);
        return;
      }

      const generation = beginSequence();
      setRevealState({
        messageIndex,
        visibleCount: 0,
        mode: "tts",
        isWaitingNextBubble: true,
      });

      const spokenTurnText = bubbles.join("\n\n").slice(0, 1500);
      const audioResult = await fetchBubbleAudio(spokenTurnText, generation);
      if (!isGenerationCurrent(generation) || readTtsMutedSnapshot()) {
        return;
      }

      if (audioResult.status !== "ok") {
        if (audioResult.status === "error" || audioResult.status === "rate_limited") {
          // Graceful degradation: never block text chat if TTS fails or hits temporary quota
          revealByTextPacing(1);
        }
        return;
      }

      // Compute proportional character-length reveal thresholds across bubbles
      const bubbleWeights = bubbles.map((b) => Math.max(1, b.length));
      const totalWeight = bubbleWeights.reduce((acc, w) => acc + w, 0);
      const thresholds: number[] = [];
      let cumulative = 0;
      for (const weight of bubbleWeights) {
        thresholds.push(cumulative / totalWeight);
        cumulative += weight;
      }

      const singleOrReduced = bubbles.length === 1 || prefersReducedMotion();
      if (singleOrReduced) {
        setRevealState(null);
      } else {
        setRevealState({
          messageIndex,
          visibleCount: 1,
          mode: "tts",
          isWaitingNextBubble: false,
        });
      }

      let highestRevealed = singleOrReduced ? bubbles.length : 1;

      const playOutcome = await playAudioUrl(audioResult.url, generation, {
        preserveOnAutoplayBlocked: true,
        onProgress: (currentTimeSec, durationSec) => {
          if (singleOrReduced || !isGenerationCurrent(generation) || readTtsMutedSnapshot()) {
            return;
          }
          const progress = Math.min(1, Math.max(0, currentTimeSec / durationSec));
          let nextVisible = highestRevealed;
          for (let idx = highestRevealed; idx < thresholds.length; idx += 1) {
            if (progress >= thresholds[idx]! * 0.92) {
              nextVisible = idx + 1;
            }
          }
          if (nextVisible > highestRevealed) {
            highestRevealed = nextVisible;
            if (nextVisible >= bubbles.length) {
              setRevealState(null);
            } else {
              setRevealState({
                messageIndex,
                visibleCount: nextVisible,
                mode: "tts",
                isWaitingNextBubble: false,
              });
            }
          }
        },
      });

      if (!isGenerationCurrent(generation) || readTtsMutedSnapshot()) {
        return;
      }

      if (playOutcome === "stopped") {
        return;
      }

      if (playOutcome === "autoplay_blocked") {
        setAutoplayBlockedTurn(messageIndex);
        revealByTextPacing(Math.max(1, highestRevealed));
        return;
      }

      if (playOutcome === "error") {
        revealByTextPacing(Math.max(1, highestRevealed));
        return;
      }

      // Playback ended cleanly — guarantee every bubble is revealed and composer is unlocked
      setRevealState(null);
    },
    [beginSequence, fetchBubbleAudio, isGenerationCurrent, isQuotaCooldownActive, playAudioUrl]
  );

  const handleReplayTurnAudio = useCallback(
    async (messageIndex: number, bubbles: string[]) => {
      if (bubbles.length === 0) return;

      stopDictation(true);
      resetQuotaCooldown();
      setReplayingTurn(messageIndex);

      try {
        if (autoplayBlockedTurn === messageIndex) {
          setAutoplayBlockedTurn(null);
          const preservedOutcome = await playPreservedAudio();
          if (preservedOutcome !== null) {
            return;
          }
        }

        const generation = beginSequence();
        const spokenTurnText = bubbles.join("\n\n").slice(0, 1500);
        const audioResult = await fetchBubbleAudio(spokenTurnText, generation);
        if (!isGenerationCurrent(generation) || audioResult.status !== "ok") {
          return;
        }
        await playAudioUrl(audioResult.url, generation);
      } finally {
        setReplayingTurn((current) => (current === messageIndex ? null : current));
      }
    },
    [
      autoplayBlockedTurn,
      beginSequence,
      fetchBubbleAudio,
      isGenerationCurrent,
      playAudioUrl,
      playPreservedAudio,
      resetQuotaCooldown,
      stopDictation,
    ]
  );

  // Auto-resize composer textarea without spawning a 1-line border-box scrollbar
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    const maxHeight = 160;
    el.style.height = "auto";
    const borderY = el.offsetHeight - el.clientHeight;
    const naturalHeight = el.scrollHeight + borderY;
    el.style.height = `${Math.min(naturalHeight, maxHeight)}px`;
    el.style.overflowY = naturalHeight > maxHeight ? "auto" : "hidden";
  }, [inputText]);

  // Automatically return cursor focus to the chat composer whenever AI finishes responding
  useEffect(() => {
    if (isComposerDisabled || errorMessage || lastMessageRole !== "assistant") return;
    const el = textareaRef.current;
    if (!el || el.disabled) return;
    el.focus({ preventScroll: true });
  }, [isComposerDisabled, errorMessage, lastMessageRole, session.messages.length]);

  const requestTurn = useCallback(
    async (params: {
      action: "start" | "chat";
      messages: InterviewMessage[];
      skipCurrentTopic: boolean;
      currentTopicKey: string;
      currentTopicProbeCount: number;
    }) => {
      abortActiveInterviewRequest();
      const controller = new AbortController();
      activeRequestAbortRef.current = controller;

      stopPlayback();
      setLoadingMode("turn");
      setRevealState(null);
      setErrorMessage(null);
      setLastFailedAction(null);

      try {
        const latestState = useCvStore.getState();
        const latestDoc = latestState.document;
        const previousSnapshot = readInterviewSessionSnapshot();
        const response = await fetch("/api/ai/interview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: params.action,
            cvLocale: latestDoc.cvLocale,
            targetPageLength: previousSnapshot.targetPageLength,
            currentDocument: latestDoc,
            jobDescription: latestState.jobDescription,
            messages: params.messages,
            skipCurrentTopic: params.skipCurrentTopic,
            currentTopicKey: params.currentTopicKey,
            currentTopicProbeCount: params.currentTopicProbeCount,
          }),
          signal: controller.signal,
        });

        if (activeRequestAbortRef.current === controller) {
          activeRequestAbortRef.current = null;
        }

        const payload = (await response.json().catch(() => ({}))) as Partial<
          InterviewTurnResponse & { error?: string }
        >;

        const responseBubbles = extractResponseBubbles(payload);
        if (!response.ok || responseBubbles.length === 0) {
          throw new Error(
            payload.error ||
              "Layanan Wawancara AI sedang tidak tersedia. Silakan klik Coba Lagi beberapa saat lagi."
          );
        }

        const nextStage: InterviewStageKey = payload.stage ?? "profile";
        const nextIntent: InterviewTurnIntent =
          payload.intent && INTERVIEW_TURN_INTENTS.includes(payload.intent)
            ? payload.intent
            : "collect_fact";
        const nextTopicKey =
          typeof payload.topicKey === "string" && payload.topicKey.trim().length > 0
            ? payload.topicKey.trim()
            : nextStage;
        const nextProbeCount = computeNextProbeCount({
          prevStage: previousSnapshot.stage,
          nextStage,
          prevTopicKey: previousSnapshot.currentTopicKey,
          nextTopicKey,
          intent: nextIntent,
          prevCount: params.currentTopicProbeCount,
          skipped: params.skipCurrentTopic,
        });

        const nextMessages: InterviewMessage[] = [
          ...params.messages,
          {
            role: "assistant",
            content: responseBubbles.join("\n\n"),
            bubbles: responseBubbles,
          },
        ];

        writeInterviewSession({
          messages: nextMessages,
          stage: nextStage,
          stageIndex: payload.stageIndex ?? 1,
          stageLabel: payload.stageLabel ?? INTERVIEW_STAGES[0]!.label,
          readyToFinalize: Boolean(payload.readyToFinalize),
          lastIntent: nextIntent,
          currentTopicKey: nextTopicKey,
          currentTopicProbeCount: nextProbeCount,
          targetPageLength: previousSnapshot.targetPageLength,
          draftResult: null,
        });

        void orchestrateBubbleReveal(nextMessages.length - 1, responseBubbles);
      } catch (err) {
        if (activeRequestAbortRef.current === controller) {
          activeRequestAbortRef.current = null;
        }
        if (controller.signal.aborted || (err instanceof Error && err.name === "AbortError")) {
          return;
        }
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "Gagal terhubung ke layanan Wawancara AI. Silakan coba lagi."
        );
        setLastFailedAction(
          params.action === "start"
            ? { type: "start" }
            : {
                type: "chat",
                messages: params.messages,
                skipCurrentTopic: params.skipCurrentTopic,
                currentTopicKey: params.currentTopicKey,
                currentTopicProbeCount: params.currentTopicProbeCount,
              }
        );
      } finally {
        setLoadingMode(null);
      }
    },
    [abortActiveInterviewRequest, orchestrateBubbleReveal, stopPlayback]
  );

  const requestFinalize = useCallback(
    async (messages: InterviewMessage[]) => {
      abortActiveInterviewRequest();
      const controller = new AbortController();
      activeRequestAbortRef.current = controller;

      stopPlayback();
      setLoadingMode("finalize");
      setErrorMessage(null);
      setLastFailedAction(null);

      try {
        const latestState = useCvStore.getState();
        const latestDoc = latestState.document;
        const currentSnapshot = readInterviewSessionSnapshot();
        const response = await fetch("/api/ai/interview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "finalize",
            cvLocale: latestDoc.cvLocale,
            targetPageLength: currentSnapshot.targetPageLength,
            currentDocument: latestDoc,
            jobDescription: latestState.jobDescription,
            messages,
          }),
          signal: controller.signal,
        });

        if (activeRequestAbortRef.current === controller) {
          activeRequestAbortRef.current = null;
        }

        const payload = (await response.json().catch(() => ({}))) as Partial<
          InterviewFinalizeResponse & { error?: string }
        >;

        if (!response.ok || !payload.summaryMessage || !payload.patch) {
          throw new Error(
            payload.error || "Gagal menyusun ringkasan CV dari wawancara. Silakan klik Coba Lagi."
          );
        }

        const current = readInterviewSessionSnapshot();
        setDeselectedSections(new Set());
        writeInterviewSession({
          ...current,
          messages,
          readyToFinalize: true,
          draftResult: {
            summaryMessage: payload.summaryMessage,
            highlights: Array.isArray(payload.highlights) ? payload.highlights : [],
            targetJobDescription:
              typeof payload.targetJobDescription === "string"
                ? payload.targetJobDescription.trim()
                : "",
            patch: payload.patch,
          },
        });
      } catch (err) {
        if (activeRequestAbortRef.current === controller) {
          activeRequestAbortRef.current = null;
        }
        if (controller.signal.aborted || (err instanceof Error && err.name === "AbortError")) {
          return;
        }
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "Gagal menyusun draf CV dari wawancara. Silakan coba lagi."
        );
        setLastFailedAction({ type: "finalize", messages });
      } finally {
        setLoadingMode(null);
      }
    },
    [abortActiveInterviewRequest, stopPlayback]
  );

  // Automatically start the first AI question once hydrated if session is empty.
  // Aborts and resets startedOnceRef when cleanup interrupts an in-flight mount (React 19 Strict Mode).
  useEffect(() => {
    if (!hydrationReady || startedOnceRef.current) return;
    if (session.messages.length > 0) {
      startedOnceRef.current = true;
      return;
    }
    startedOnceRef.current = true;

    let cancelled = false;
    let completed = false;
    const controller = new AbortController();
    const latestState = useCvStore.getState();
    const latestDoc = latestState.document;

    void (async () => {
      try {
        const currentSnapshot = readInterviewSessionSnapshot();
        const response = await fetch("/api/ai/interview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "start",
            cvLocale: latestDoc.cvLocale,
            targetPageLength: currentSnapshot.targetPageLength,
            currentDocument: latestDoc,
            jobDescription: latestState.jobDescription,
            messages: [],
            skipCurrentTopic: false,
            currentTopicKey: "profile:intro",
            currentTopicProbeCount: 0,
          }),
          signal: controller.signal,
        });

        const payload = (await response.json().catch(() => ({}))) as Partial<
          InterviewTurnResponse & { error?: string }
        >;

        if (cancelled) return;
        const responseBubbles = extractResponseBubbles(payload);
        if (!response.ok || responseBubbles.length === 0) {
          throw new Error(
            payload.error ||
              "Layanan Wawancara AI sedang tidak tersedia. Silakan klik Coba Lagi beberapa saat lagi."
          );
        }

        const nextIntent: InterviewTurnIntent =
          payload.intent && INTERVIEW_TURN_INTENTS.includes(payload.intent)
            ? payload.intent
            : "rapport";
        const nextStage: InterviewStageKey = payload.stage ?? "profile";
        const nextTopicKey =
          typeof payload.topicKey === "string" && payload.topicKey.trim().length > 0
            ? payload.topicKey.trim()
            : `${nextStage}:intro`;

        completed = true;
        writeInterviewSession({
          messages: [
            {
              role: "assistant",
              content: responseBubbles.join("\n\n"),
              bubbles: responseBubbles,
            },
          ],
          stage: nextStage,
          stageIndex: payload.stageIndex ?? 1,
          stageLabel: payload.stageLabel ?? INTERVIEW_STAGES[0]!.label,
          readyToFinalize: Boolean(payload.readyToFinalize),
          lastIntent: nextIntent,
          currentTopicKey: nextTopicKey,
          currentTopicProbeCount: 0,
          targetPageLength: currentSnapshot.targetPageLength,
          draftResult: null,
        });

        void orchestrateBubbleReveal(0, responseBubbles);
      } catch (err) {
        if (cancelled || (err instanceof Error && err.name === "AbortError")) return;
        completed = true;
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "Gagal terhubung ke layanan Wawancara AI. Silakan coba lagi."
        );
        setLastFailedAction({ type: "start" });
      }
    })();

    return () => {
      cancelled = true;
      if (!completed) {
        controller.abort();
        startedOnceRef.current = false;
      }
    };
  }, [hydrationReady, orchestrateBubbleReveal, session.messages.length]);

  const handleToggleMute = () => {
    setAutoplayBlockedTurn(null);
    toggleMute(() => {
      setRevealState(null);
    });
  };

  const handleTargetPageLengthChange = (nextLength: InterviewTargetPageLength) => {
    if (session.targetPageLength === nextLength) return;
    writeInterviewSession({
      ...session,
      targetPageLength: nextLength,
    });
  };

  const handleToggleDictation = () => {
    if (isComposerDisabled || !isSpeechSupported) return;
    if (isListening) {
      stopDictation(false);
      return;
    }

    const SpeechCtor = getSpeechRecognitionConstructor();
    if (!SpeechCtor) return;

    stopPlayback();
    stopDictation(true);

    try {
      const recognition = new SpeechCtor();
      recognition.lang = cvDoc.cvLocale === "en" ? "en-US" : "id-ID";
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onresult = (event) => {
        let finalChunk = "";
        let interimChunk = "";
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const res = event.results[i];
          const transcript = res?.[0]?.transcript?.trim() ?? "";
          if (!transcript) continue;
          if (res?.isFinal) {
            finalChunk = finalChunk ? `${finalChunk} ${transcript}` : transcript;
          } else {
            interimChunk = interimChunk ? `${interimChunk} ${transcript}` : transcript;
          }
        }
        setInterimTranscript(interimChunk);
        if (finalChunk) {
          setInputText((prev) => {
            const trimmedPrev = prev.trimEnd();
            return trimmedPrev ? `${trimmedPrev} ${finalChunk}` : finalChunk;
          });
        }
      };

      recognition.onerror = () => {
        recognitionRef.current = null;
        setIsListening(false);
        setInterimTranscript("");
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        setIsListening(false);
        setInterimTranscript("");
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      setInterimTranscript("");
    }
  };

  const handleSend = () => {
    const trimmed = inputText.trim();
    if (!trimmed || isBusy || reachedTurnLimit) return;

    stopDictation(true);
    stopPlayback();
    const nextMessages: InterviewMessage[] = [
      ...session.messages,
      { role: "user", content: trimmed },
    ];
    writeInterviewSession({
      ...session,
      messages: nextMessages,
      draftResult: null,
    });
    setInputText("");
    void requestTurn({
      action: "chat",
      messages: nextMessages,
      skipCurrentTopic: false,
      currentTopicKey: session.currentTopicKey,
      currentTopicProbeCount: session.currentTopicProbeCount,
    });
  };

  const handleSkipTopic = () => {
    if (isBusy || reachedTurnLimit) return;
    stopDictation(true);
    stopPlayback();
    const skipLabel =
      session.lastIntent === "probe_deeper"
        ? "Cukup untuk bagian ini, lanjut ke topik berikutnya ya."
        : "Lewati topik ini, lanjut ke pertanyaan berikutnya.";
    const nextMessages: InterviewMessage[] = [
      ...session.messages,
      { role: "user", content: skipLabel },
    ];
    writeInterviewSession({
      ...session,
      messages: nextMessages,
      currentTopicProbeCount: 0,
      draftResult: null,
    });
    void requestTurn({
      action: "chat",
      messages: nextMessages,
      skipCurrentTopic: true,
      currentTopicKey: session.currentTopicKey,
      currentTopicProbeCount: 0,
    });
  };

  const handleFinalize = () => {
    if (isBusy || !hasUserReply) return;
    stopDictation(true);
    stopPlayback();
    void requestFinalize(session.messages);
  };

  const handleRetry = () => {
    if (!lastFailedAction || isBusy) return;
    if (lastFailedAction.type === "start") {
      void requestTurn({
        action: "start",
        messages: [],
        skipCurrentTopic: false,
        currentTopicKey: "profile:intro",
        currentTopicProbeCount: 0,
      });
      return;
    }
    if (lastFailedAction.type === "chat") {
      void requestTurn({
        action: "chat",
        messages: lastFailedAction.messages,
        skipCurrentTopic: lastFailedAction.skipCurrentTopic,
        currentTopicKey: lastFailedAction.currentTopicKey,
        currentTopicProbeCount: lastFailedAction.currentTopicProbeCount,
      });
      return;
    }
    void requestFinalize(lastFailedAction.messages);
  };

  const changeSummaryItems = useMemo(
    () => (session.draftResult ? summarizeInterviewPatch(session.draftResult.patch, cvDoc) : []),
    [cvDoc, session.draftResult]
  );

  const selectedSectionKeys = useMemo(
    () => changeSummaryItems.map((item) => item.key).filter((key) => !deselectedSections.has(key)),
    [changeSummaryItems, deselectedSections]
  );

  const effectivePatch = useMemo(() => {
    if (!session.draftResult) return null;
    if (changeSummaryItems.length === 0) return session.draftResult.patch;
    return filterInterviewPatchBySections(session.draftResult.patch, selectedSectionKeys);
  }, [changeSummaryItems.length, selectedSectionKeys, session.draftResult]);

  const canApplySelectedPatch =
    session.draftResult !== null &&
    (changeSummaryItems.length === 0 || selectedSectionKeys.length > 0);

  const handleToggleSectionKey = (key: InterviewPatchSectionKey) => {
    setDeselectedSections((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const handleApplyToCv = () => {
    if (!session.draftResult || !effectivePatch || !canApplySelectedPatch) return;
    stopDictation(true);
    stopPlayback();
    const extractedJd = session.draftResult.targetJobDescription?.trim();
    updateDocument((doc) => mergeInterviewPatchIntoCv(doc, effectivePatch), { immediate: true });
    if (extractedJd) {
      setJobDescription(extractedJd);
    }
    clearInterviewSession();
    router.push("/");
  };

  const handleContinueChat = () => {
    setDeselectedSections(new Set());
    writeInterviewSession({
      ...session,
      draftResult: null,
    });
    window.requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
  };

  const handleRestartSession = () => {
    if (isBusy) return;
    stopDictation(true);
    stopPlayback();
    resetQuotaCooldown();
    setInputText("");
    setDeselectedSections(new Set());
    setRevealState(null);
    setErrorMessage(null);
    setLastFailedAction(null);
    clearInterviewSession();
    startedOnceRef.current = true;
    void requestTurn({
      action: "start",
      messages: [],
      skipCurrentTopic: false,
      currentTopicKey: "profile:intro",
      currentTopicProbeCount: 0,
    });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleSend();
    }
  };

  const previewAts = useMemo(() => {
    if (!session.draftResult || !effectivePatch) return null;
    const previewDoc = mergeInterviewPatchIntoCv(cvDoc, effectivePatch);
    const effectiveJd = session.draftResult.targetJobDescription?.trim() || jobDescription;
    return evaluateAtsScore(previewDoc, effectiveJd);
  }, [cvDoc, effectivePatch, jobDescription, session.draftResult]);

  const previewAtsActionableWarnings = previewAts
    ? previewAts.warnings.filter((w) => w.severity !== "pass").slice(0, 2)
    : [];

  return (
    <div className="flex h-[100dvh] flex-col bg-neutral text-primary">
      {/* Ultra-minimal distraction-free top strip (no editor navbar or menus) */}
      <header className="shrink-0 border-b border-outline/80 bg-surface/95">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between gap-2 px-4">
          <h1 className="sr-only">Wawancara AI Penyusun CV AksaraCV</h1>

          <Link
            href="/"
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-sm px-2 text-[13.5px] font-semibold text-primary transition-colors hover:bg-neutral focus-visible:outline-2 focus-visible:outline-tertiary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Kembali</span>
          </Link>

          <div className="flex min-w-0 flex-1 items-center justify-end gap-1 sm:gap-2.5">
            <span
              data-testid="interview-stage-indicator"
              className="min-w-0 truncate font-mono text-[11.5px] font-medium text-secondary"
            >
              Tahap {session.stageIndex}/{INTERVIEW_STAGES.length} · {session.stageLabel}
            </span>

            <button
              type="button"
              data-testid="interview-tts-mute-button"
              onClick={handleToggleMute}
              aria-pressed={isMuted}
              aria-label={isMuted ? "Aktifkan suara AI" : "Matikan suara AI untuk hemat token"}
              title={
                isMuted
                  ? "Suara mati (hemat token) — klik untuk nyalakan"
                  : isQuotaLimited
                    ? "Suara AI sedang jeda sementara (batas kuota) — otomatis aktif kembali dalam ~30 detik"
                    : "Suara aktif — klik untuk matikan"
              }
              className={`inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1 rounded-sm px-2 text-[12px] font-medium transition-colors hover:bg-neutral focus-visible:outline-2 focus-visible:outline-tertiary sm:min-h-[36px] sm:min-w-0 ${
                !isMuted && isSpeaking
                  ? "text-tertiary"
                  : !isMuted && isQuotaLimited
                    ? "text-warning"
                    : "text-secondary hover:text-primary"
              }`}
            >
              {isMuted ? (
                <VolumeX className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {isMuted ? "Suara mati" : isQuotaLimited ? "Suara (jeda)" : "Suara"}
              </span>
            </button>

            {hasUserReply || errorMessage ? (
              <button
                type="button"
                onClick={handleRestartSession}
                disabled={isBusy}
                aria-label="Mulai sesi wawancara baru"
                title="Mulai sesi baru"
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1 rounded-sm px-2 text-[12px] font-medium text-secondary transition-colors hover:bg-neutral hover:text-primary focus-visible:outline-2 focus-visible:outline-tertiary disabled:opacity-40 sm:min-h-[36px] sm:min-w-0"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Mulai sesi baru</span>
              </button>
            ) : null}
          </div>
        </div>
      </header>

      {/* Centered Editorial Chat Viewport */}
      <main
        aria-label="Percakapan Wawancara AI AksaraCV"
        className="flex-1 overflow-y-auto px-4 py-6"
      >
        <div className="mx-auto flex min-h-full max-w-2xl flex-col gap-4 pb-6">
          {session.messages.length === 0 && isLoading ? (
            <div
              role="status"
              aria-live="polite"
              data-testid="interview-loading-status"
              className="my-auto flex items-center justify-center gap-2.5 self-center py-8 text-[13.5px] text-secondary"
            >
              <Loader2 className="h-4 w-4 animate-spin text-tertiary" aria-hidden="true" />
              <span>
                {cvDoc.fullName.trim()
                  ? "Membaca lembar CV kamu dulu ya..."
                  : "Menyiapkan obrolan wawancara CV..."}
              </span>
            </div>
          ) : null}

          {session.messages.map((msg, idx) => {
            if (msg.role === "assistant") {
              const allBubbles = getMessageBubbles(msg);
              const isCurrentRevealing = revealState?.messageIndex === idx;
              const visibleBubbles = isCurrentRevealing
                ? allBubbles.slice(0, revealState.visibleCount)
                : allBubbles;
              const showTypingIndicator = Boolean(
                isCurrentRevealing && revealState?.isWaitingNextBubble
              );

              return (
                <div
                  key={`msg-${idx}`}
                  data-testid="assistant-turn"
                  className="flex items-start gap-2.5 self-start sm:max-w-[88%]"
                >
                  <span
                    aria-hidden="true"
                    className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-tertiary/20 bg-tertiary/10 text-tertiary"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                  </span>
                  <div
                    className="flex flex-col items-start gap-1.5"
                    aria-live="polite"
                    aria-atomic="false"
                    aria-relevant="additions"
                  >
                    {visibleBubbles.map((bubbleText, bubbleIdx) => (
                      <div
                        key={`msg-${idx}-b-${bubbleIdx}`}
                        data-testid="assistant-bubble"
                        className={`rounded-2xl border border-outline bg-surface px-4 py-2.5 text-[14px] leading-relaxed whitespace-pre-line text-primary shadow-[0_1px_2px_rgba(17,24,39,0.03)] ${
                          bubbleIdx === 0 ? "rounded-tl-sm" : "rounded-tl-md"
                        }`}
                      >
                        {bubbleText}
                      </div>
                    ))}

                    {showTypingIndicator ? (
                      <div
                        data-testid="ai-typing-indicator"
                        aria-label={
                          revealState?.mode === "tts" && visibleBubbles.length === 0
                            ? "Konsultan sedang menyiapkan pesan suara"
                            : "Konsultan sedang mengetik pesan lanjutan"
                        }
                        className="inline-flex items-center gap-1 rounded-2xl rounded-tl-md border border-outline bg-surface px-3.5 py-2.5 text-secondary shadow-[0_1px_2px_rgba(17,24,39,0.03)]"
                      >
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 animate-bounce rounded-full bg-secondary/70 [animation-delay:0ms] motion-reduce:animate-none"
                        />
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 animate-bounce rounded-full bg-secondary/70 [animation-delay:150ms] motion-reduce:animate-none"
                        />
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 animate-bounce rounded-full bg-secondary/70 [animation-delay:300ms] motion-reduce:animate-none"
                        />
                      </div>
                    ) : null}

                    {!isCurrentRevealing &&
                    !isLoading &&
                    idx === session.messages.length - 1 &&
                    (!isMuted || autoplayBlockedTurn === idx) ? (
                      <button
                        type="button"
                        data-testid="interview-replay-audio-button"
                        disabled={replayingTurn === idx}
                        onClick={() => void handleReplayTurnAudio(idx, allBubbles)}
                        aria-label={
                          autoplayBlockedTurn === idx
                            ? "Putar suara AI yang diblokir browser"
                            : "Putar ulang suara pesan AI"
                        }
                        className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-2.5 text-[11.5px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-tertiary disabled:opacity-50 ${
                          autoplayBlockedTurn === idx
                            ? "border border-tertiary/40 bg-tertiary/10 text-tertiary hover:bg-tertiary hover:text-on-tertiary"
                            : "text-secondary hover:bg-surface hover:text-primary"
                        }`}
                      >
                        {replayingTurn === idx ? (
                          <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                        ) : (
                          <Volume2 className="h-3 w-3" aria-hidden="true" />
                        )}
                        <span>{autoplayBlockedTurn === idx ? "Putar suara" : "Putar ulang"}</span>
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            }

            return (
              <div
                key={`msg-${idx}`}
                className="max-w-[85%] self-end rounded-2xl rounded-tr-sm bg-primary px-4 py-2.5 text-[14px] leading-relaxed whitespace-pre-line text-on-primary shadow-[0_1px_2px_rgba(17,24,39,0.06)]"
              >
                {msg.content}
              </div>
            );
          })}

          {session.messages.length > 0 && isLoading ? (
            <div
              role="status"
              aria-live="polite"
              data-testid="interview-loading-status"
              className="flex items-center justify-center gap-2.5 self-center py-3 text-[13.5px] text-secondary"
            >
              <Loader2 className="h-4 w-4 animate-spin text-tertiary" aria-hidden="true" />
              <span>
                {loadingMode === "finalize"
                  ? "Menyusun ringkasan profil CV kamu..."
                  : "Sedang menyimak..."}
              </span>
            </div>
          ) : null}

          {/* Final Session Review & Apply Summary Card */}
          {session.draftResult ? (
            <section
              aria-label="Ringkasan hasil wawancara CV"
              className="rounded-lg border border-tertiary/30 bg-surface p-5 shadow-sm"
            >
              <div className="flex items-start gap-2.5">
                <span
                  aria-hidden="true"
                  className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-tertiary text-on-tertiary"
                >
                  <CheckCircle2 className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-[15px] font-bold text-primary">Draf CV Siap Diterapkan</h2>
                  <p className="mt-1 text-[13.5px] leading-relaxed text-secondary">
                    {session.draftResult.summaryMessage}
                  </p>
                </div>
              </div>

              {previewAts ? (
                <div
                  data-testid="interview-ats-preview"
                  className="mt-4 rounded-md border border-outline bg-neutral/70 p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[12.5px] font-semibold text-primary">
                      Estimasi Skor ATS
                    </span>
                    <span
                      data-testid="interview-ats-score-badge"
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[12px] font-bold ${
                        getAtsScoreVariant(previewAts.score) === "pass"
                          ? "border-tertiary/30 bg-tertiary/10 text-tertiary"
                          : getAtsScoreVariant(previewAts.score) === "warn"
                            ? "border-warning/30 bg-warning/10 text-warning"
                            : "border-error/30 bg-error/10 text-error"
                      }`}
                    >
                      {previewAts.score}/100
                    </span>
                  </div>

                  <div className="mt-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                    {[
                      { label: "Kelengkapan", value: `${previewAts.breakdown.completeness}/30` },
                      { label: "Metrik", value: `${previewAts.breakdown.impactMetrics}/20` },
                      { label: "Kata Kerja", value: `${previewAts.breakdown.actionVerbs}/15` },
                      { label: "Kata Kunci", value: `${previewAts.breakdown.keywordMatch}/25` },
                      { label: "Format", value: `${previewAts.breakdown.formatting}/10` },
                    ].map((metric) => (
                      <div
                        key={metric.label}
                        className="rounded border border-outline/70 bg-surface px-2 py-1.5 text-center"
                      >
                        <div className="text-[10.5px] text-secondary">{metric.label}</div>
                        <div className="font-mono text-[12px] font-semibold text-primary">
                          {metric.value}
                        </div>
                      </div>
                    ))}
                  </div>

                  {previewAtsActionableWarnings.length > 0 ? (
                    <ul className="mt-2.5 space-y-1 text-[12px] text-secondary">
                      {previewAtsActionableWarnings.map((warning) => (
                        <li key={warning.id} className="flex items-start gap-1.5">
                          <span aria-hidden="true" className="text-warning">
                            •
                          </span>
                          <span>{warning.message}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}

              {changeSummaryItems.length > 0 ? (
                <div className="mt-4 rounded-md border border-outline bg-neutral/70 p-3">
                  <div className="mb-2 flex items-center justify-between gap-2 text-[11.5px] font-medium text-secondary">
                    <span>Pilih bagian yang ingin diterapkan</span>
                    <span className="font-mono">
                      {selectedSectionKeys.length}/{changeSummaryItems.length} dipilih
                    </span>
                  </div>
                  <ul className="space-y-1.5 text-[13px]">
                    {changeSummaryItems.map((item) => {
                      const isChecked = !deselectedSections.has(item.key);
                      return (
                        <li key={item.key}>
                          <label className="flex min-h-[36px] cursor-pointer items-center justify-between gap-3 rounded-sm px-1.5 py-1 transition-colors hover:bg-surface/80">
                            <span className="flex min-w-0 items-center gap-2">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => handleToggleSectionKey(item.key)}
                                data-testid={`interview-section-checkbox-${item.key}`}
                                aria-label={`Terapkan bagian ${item.section}`}
                                className="h-4 w-4 shrink-0 rounded border-outline accent-tertiary focus-visible:outline-2 focus-visible:outline-tertiary"
                              />
                              <span
                                className={`font-semibold ${
                                  isChecked ? "text-primary" : "text-secondary line-through"
                                }`}
                              >
                                {item.section}
                              </span>
                              <span
                                className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                                  item.status === "baru"
                                    ? "bg-tertiary/15 text-tertiary"
                                    : "border border-outline/80 bg-surface text-secondary"
                                }`}
                              >
                                {item.status === "baru" ? "Baru" : "Diperbarui"}
                              </span>
                            </span>
                            <span className="text-right text-[12px] text-secondary">
                              {item.detail}
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : session.draftResult.highlights.length > 0 ? (
                <ul className="mt-4 list-disc space-y-1 pl-5 text-[13px] text-secondary">
                  {session.draftResult.highlights.map((hl, idx) => (
                    <li key={`hl-${idx}`}>{hl}</li>
                  ))}
                </ul>
              ) : null}

              <p className="mt-3 text-[12px] text-secondary">
                Data CV lama kamu yang tidak dibahas tetap dipertahankan, dan perubahan ini bisa
                dibatalkan kapan saja lewat <strong>Undo (Ctrl+Z)</strong> di lembar editor.
              </p>

              <div className="mt-4 flex flex-col items-stretch gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
                <button
                  type="button"
                  onClick={handleApplyToCv}
                  disabled={!canApplySelectedPatch}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-sm bg-tertiary px-4 text-[13.5px] font-semibold text-on-tertiary transition-colors hover:bg-primary focus-visible:outline-2 focus-visible:outline-tertiary disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Terapkan ke Lembar CV</span>
                </button>
                <button
                  type="button"
                  onClick={handleContinueChat}
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-sm border border-outline bg-surface px-4 text-[13.5px] font-semibold text-primary transition-colors hover:bg-neutral focus-visible:outline-2 focus-visible:outline-tertiary sm:w-auto"
                >
                  Lanjut Edit di Chat
                </button>
              </div>
            </section>
          ) : null}

          {/* Honest Inline Error Card with Retry */}
          {errorMessage ? (
            <div
              role="alert"
              className="flex flex-col gap-3 rounded-lg border border-error/30 bg-surface p-4 text-[13.5px] text-primary shadow-xs sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
                <p className="leading-snug">{errorMessage}</p>
              </div>
              {lastFailedAction ? (
                <button
                  type="button"
                  onClick={handleRetry}
                  disabled={isLoading}
                  className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-sm border border-outline bg-neutral px-3 text-[12.5px] font-semibold text-primary transition-colors hover:bg-surface disabled:opacity-40"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Coba Lagi</span>
                </button>
              ) : null}
            </div>
          ) : null}

          <div ref={messagesEndRef} />
        </div>
      </main>

      {/* Focused Bottom Reply Composer */}
      <footer className="shrink-0 border-t border-outline bg-surface px-4 py-3">
        <div className="mx-auto max-w-2xl">
          {session.messages.length > 0 && !session.draftResult ? (
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleSkipTopic}
                  disabled={isBusy || reachedTurnLimit}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-outline bg-neutral px-3.5 text-[12px] font-medium text-secondary transition-colors hover:border-primary/30 hover:text-primary focus-visible:outline-2 focus-visible:outline-tertiary disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-[34px] sm:px-3"
                >
                  <FastForward className="h-3 w-3" aria-hidden="true" />
                  <span>
                    {session.lastIntent === "probe_deeper" ? "Lanjut topik lain" : "Lewati"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleFinalize}
                  disabled={isBusy || !hasUserReply}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 text-[12px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-tertiary disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-[34px] sm:px-3 ${
                    hasUserReply && (session.readyToFinalize || reachedTurnLimit)
                      ? "border-tertiary bg-tertiary text-on-tertiary hover:bg-primary"
                      : "border-tertiary/40 bg-tertiary/10 text-tertiary hover:bg-tertiary hover:text-on-tertiary"
                  }`}
                >
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  <span>Selesai &amp; Susun CV</span>
                </button>
              </div>

              <div
                role="group"
                aria-label="Target panjang halaman CV"
                data-testid="interview-page-length-selector"
                className="inline-flex items-center rounded-full border border-outline bg-neutral p-0.5 text-[11.5px]"
              >
                {([1, 2] as const).map((pages) => {
                  const active = session.targetPageLength === pages;
                  return (
                    <button
                      key={pages}
                      type="button"
                      disabled={isBusy}
                      aria-pressed={active}
                      onClick={() => handleTargetPageLengthChange(pages)}
                      title={
                        pages === 1
                          ? "Susun CV ringkas agar muat 1 halaman A4"
                          : "Susun CV lebih detail untuk 2 halaman A4"
                      }
                      className={`inline-flex min-h-[34px] items-center rounded-full px-2.5 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-tertiary disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-[28px] ${
                        active
                          ? "bg-surface text-primary shadow-2xs"
                          : "text-secondary hover:text-primary"
                      }`}
                    >
                      {pages} Hal. A4
                    </button>
                  );
                })}
              </div>

              {reachedTurnLimit ? (
                <span className="text-[11.5px] font-medium text-warning">
                  Batas sesi tercapai — klik Selesai &amp; Susun CV.
                </span>
              ) : null}
            </div>
          ) : null}

          {isListening ? (
            <div
              role="status"
              aria-live="polite"
              data-testid="interview-dictation-status"
              className="mb-1.5 flex items-center gap-2 text-[12px] text-tertiary"
            >
              <span
                aria-hidden="true"
                className="h-2 w-2 animate-pulse rounded-full bg-tertiary motion-reduce:animate-none"
              />
              <span className="truncate">
                {interimTranscript
                  ? `Mendengarkan: "${interimTranscript}"`
                  : "Mikrofon aktif — silakan berbicara santai..."}
              </span>
            </div>
          ) : null}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-end gap-2"
          >
            <textarea
              ref={textareaRef}
              rows={1}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isComposerDisabled}
              aria-label="Balas pertanyaan wawancara AI"
              placeholder={
                session.draftResult
                  ? "Pilih tombol di atas..."
                  : reachedTurnLimit
                    ? "Klik Selesai & Susun CV..."
                    : "Balas santai di sini..."
              }
              className="max-h-40 min-h-[44px] flex-1 resize-none overflow-hidden rounded-md border border-outline bg-neutral px-3.5 py-[9px] text-[14px] leading-6 text-primary placeholder:text-[#6b7280] focus:border-tertiary focus:bg-surface focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
            />
            {isSpeechSupported ? (
              <button
                type="button"
                data-testid="interview-mic-button"
                onClick={handleToggleDictation}
                disabled={isComposerDisabled}
                aria-pressed={isListening}
                aria-label={isListening ? "Hentikan dikte suara" : "Mulai dikte suara"}
                title={
                  isListening
                    ? "Sedang mendengarkan — klik untuk berhenti"
                    : "Dikte jawaban lewat mikrofon"
                }
                className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border transition-colors focus-visible:outline-2 focus-visible:outline-tertiary disabled:cursor-not-allowed disabled:opacity-35 ${
                  isListening
                    ? "border-tertiary bg-tertiary/10 text-tertiary hover:bg-tertiary/20"
                    : "border-outline bg-neutral text-secondary hover:bg-surface hover:text-primary"
                }`}
              >
                {isListening ? (
                  <MicOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Mic className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            ) : null}
            <button
              type="submit"
              disabled={!inputText.trim() || isComposerDisabled}
              aria-label="Kirim jawaban"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-primary text-on-primary transition-colors hover:bg-tertiary focus-visible:outline-2 focus-visible:outline-tertiary disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ArrowUp className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      </footer>
    </div>
  );
}
