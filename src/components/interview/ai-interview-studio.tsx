"use client";

import {
  useCallback,
  useEffect,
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
  RefreshCw,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import {
  INTERVIEW_STAGES,
  MAX_INTERVIEW_MESSAGES,
  mergeInterviewPatchIntoCv,
  summarizeInterviewPatch,
  type InterviewFinalizeResponse,
  type InterviewMessage,
  type InterviewStageKey,
  type InterviewTurnResponse,
} from "@/lib/ai-interview";
import { useCvStore } from "@/store/cv-store";

const INTERVIEW_SESSION_STORAGE_KEY = "aksara-cv:interview-session-v1";

interface InterviewSessionState {
  messages: InterviewMessage[];
  stage: InterviewStageKey;
  stageIndex: number;
  stageLabel: string;
  readyToFinalize: boolean;
  draftResult: InterviewFinalizeResponse | null;
}

const EMPTY_SESSION: InterviewSessionState = {
  messages: [],
  stage: "profile",
  stageIndex: 1,
  stageLabel: INTERVIEW_STAGES[0]!.label,
  readyToFinalize: false,
  draftResult: null,
};

type RetryAction =
  | { type: "start" }
  | { type: "chat"; messages: InterviewMessage[]; skipCurrentTopic: boolean }
  | { type: "finalize"; messages: InterviewMessage[] };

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
    cachedRawSession = raw;
    cachedParsedSession = {
      messages: parsed.messages.filter(
        (m): m is InterviewMessage =>
          Boolean(m) &&
          (m.role === "assistant" || m.role === "user") &&
          typeof m.content === "string" &&
          m.content.trim().length > 0
      ),
      stage: parsed.stage ?? "profile",
      stageIndex: typeof parsed.stageIndex === "number" ? parsed.stageIndex : 1,
      stageLabel:
        typeof parsed.stageLabel === "string" && parsed.stageLabel
          ? parsed.stageLabel
          : INTERVIEW_STAGES[0]!.label,
      readyToFinalize: Boolean(parsed.readyToFinalize),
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
  const hasHydrated = useCvStore((s) => s.hasHydrated);
  const updateDocument = useCvStore((s) => s.updateDocument);

  const session = useSyncExternalStore(
    subscribeInterviewSession,
    readInterviewSessionSnapshot,
    () => EMPTY_SESSION
  );

  const [inputText, setInputText] = useState("");
  const [loadingMode, setLoadingMode] = useState<"turn" | "finalize" | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastFailedAction, setLastFailedAction] = useState<RetryAction | null>(null);
  const [hydrationFallbackReady, setHydrationFallbackReady] = useState(false);
  const hydrationReady =
    hasHydrated || Boolean(useCvStore.persist?.hasHydrated?.()) || hydrationFallbackReady;

  const startedOnceRef = useRef(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const isInitialStarting = session.messages.length === 0 && !errorMessage;
  const isLoading = loadingMode !== null || isInitialStarting;
  const hasUserReply = session.messages.some((m) => m.role === "user");
  const reachedTurnLimit = session.messages.length >= MAX_INTERVIEW_MESSAGES;
  const isComposerDisabled = isLoading || reachedTurnLimit || session.draftResult !== null;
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
    scrollToLatest();
  }, [session.messages.length, session.draftResult, isLoading, errorMessage, scrollToLatest]);

  // Auto-resize composer textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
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
    }) => {
      setLoadingMode("turn");
      setErrorMessage(null);
      setLastFailedAction(null);

      try {
        const latestDoc = useCvStore.getState().document;
        const response = await fetch("/api/ai/interview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: params.action,
            cvLocale: latestDoc.cvLocale,
            currentDocument: latestDoc,
            messages: params.messages,
            skipCurrentTopic: params.skipCurrentTopic,
          }),
        });

        const payload = (await response.json().catch(() => ({}))) as Partial<
          InterviewTurnResponse & { error?: string }
        >;

        if (!response.ok || !payload.reply) {
          throw new Error(
            payload.error ||
              "Layanan Wawancara AI sedang tidak tersedia. Silakan klik Coba Lagi beberapa saat lagi."
          );
        }

        const nextMessages: InterviewMessage[] = [
          ...params.messages,
          { role: "assistant", content: payload.reply },
        ];

        writeInterviewSession({
          messages: nextMessages,
          stage: payload.stage ?? "profile",
          stageIndex: payload.stageIndex ?? 1,
          stageLabel: payload.stageLabel ?? INTERVIEW_STAGES[0]!.label,
          readyToFinalize: Boolean(payload.readyToFinalize),
          draftResult: null,
        });
      } catch (err) {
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
              }
        );
      } finally {
        setLoadingMode(null);
      }
    },
    []
  );

  const requestFinalize = useCallback(async (messages: InterviewMessage[]) => {
    setLoadingMode("finalize");
    setErrorMessage(null);
    setLastFailedAction(null);

    try {
      const latestDoc = useCvStore.getState().document;
      const response = await fetch("/api/ai/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "finalize",
          cvLocale: latestDoc.cvLocale,
          currentDocument: latestDoc,
          messages,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as Partial<
        InterviewFinalizeResponse & { error?: string }
      >;

      if (!response.ok || !payload.summaryMessage || !payload.patch) {
        throw new Error(
          payload.error || "Gagal menyusun ringkasan CV dari wawancara. Silakan klik Coba Lagi."
        );
      }

      const current = readInterviewSessionSnapshot();
      writeInterviewSession({
        ...current,
        messages,
        readyToFinalize: true,
        draftResult: {
          summaryMessage: payload.summaryMessage,
          highlights: Array.isArray(payload.highlights) ? payload.highlights : [],
          patch: payload.patch,
        },
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Gagal menyusun draf CV dari wawancara. Silakan coba lagi."
      );
      setLastFailedAction({ type: "finalize", messages });
    } finally {
      setLoadingMode(null);
    }
  }, []);

  // Automatically start the first AI question once hydrated if session is empty
  useEffect(() => {
    if (!hydrationReady || startedOnceRef.current) return;
    if (session.messages.length > 0) {
      startedOnceRef.current = true;
      return;
    }
    startedOnceRef.current = true;

    let cancelled = false;
    const latestDoc = useCvStore.getState().document;

    void (async () => {
      try {
        const response = await fetch("/api/ai/interview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "start",
            cvLocale: latestDoc.cvLocale,
            currentDocument: latestDoc,
            messages: [],
            skipCurrentTopic: false,
          }),
        });

        const payload = (await response.json().catch(() => ({}))) as Partial<
          InterviewTurnResponse & { error?: string }
        >;

        if (cancelled) return;
        if (!response.ok || !payload.reply) {
          throw new Error(
            payload.error ||
              "Layanan Wawancara AI sedang tidak tersedia. Silakan klik Coba Lagi beberapa saat lagi."
          );
        }

        writeInterviewSession({
          messages: [{ role: "assistant", content: payload.reply }],
          stage: payload.stage ?? "profile",
          stageIndex: payload.stageIndex ?? 1,
          stageLabel: payload.stageLabel ?? INTERVIEW_STAGES[0]!.label,
          readyToFinalize: Boolean(payload.readyToFinalize),
          draftResult: null,
        });
      } catch (err) {
        if (cancelled) return;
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
    };
  }, [hydrationReady, session.messages.length]);

  const handleSend = () => {
    const trimmed = inputText.trim();
    if (!trimmed || isLoading || reachedTurnLimit) return;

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
    void requestTurn({ action: "chat", messages: nextMessages, skipCurrentTopic: false });
  };

  const handleSkipTopic = () => {
    if (isLoading || reachedTurnLimit) return;
    const nextMessages: InterviewMessage[] = [
      ...session.messages,
      { role: "user", content: "Lewati topik ini, lanjut ke pertanyaan berikutnya." },
    ];
    writeInterviewSession({
      ...session,
      messages: nextMessages,
      draftResult: null,
    });
    void requestTurn({ action: "chat", messages: nextMessages, skipCurrentTopic: true });
  };

  const handleFinalize = () => {
    if (isLoading || !hasUserReply) return;
    void requestFinalize(session.messages);
  };

  const handleRetry = () => {
    if (!lastFailedAction || isLoading) return;
    if (lastFailedAction.type === "start") {
      void requestTurn({ action: "start", messages: [], skipCurrentTopic: false });
      return;
    }
    if (lastFailedAction.type === "chat") {
      void requestTurn({
        action: "chat",
        messages: lastFailedAction.messages,
        skipCurrentTopic: lastFailedAction.skipCurrentTopic,
      });
      return;
    }
    void requestFinalize(lastFailedAction.messages);
  };

  const handleApplyToCv = () => {
    if (!session.draftResult) return;
    const patch = session.draftResult.patch;
    updateDocument((doc) => mergeInterviewPatchIntoCv(doc, patch), { immediate: true });
    clearInterviewSession();
    router.push("/");
  };

  const handleContinueChat = () => {
    writeInterviewSession({
      ...session,
      draftResult: null,
    });
    window.requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
  };

  const handleRestartSession = () => {
    if (isLoading) return;
    setInputText("");
    setErrorMessage(null);
    setLastFailedAction(null);
    clearInterviewSession();
    startedOnceRef.current = true;
    void requestTurn({ action: "start", messages: [], skipCurrentTopic: false });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleSend();
    }
  };

  const changeSummaryItems = session.draftResult
    ? summarizeInterviewPatch(session.draftResult.patch)
    : [];

  return (
    <div className="flex h-[100dvh] flex-col bg-neutral text-primary">
      {/* Ultra-minimal distraction-free top strip (no editor navbar or menus) */}
      <header className="shrink-0 border-b border-outline/80 bg-surface/95">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between gap-2 px-4">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-sm px-2 text-[13.5px] font-semibold text-primary transition-colors hover:bg-neutral focus-visible:outline-2 focus-visible:outline-tertiary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Kembali</span>
          </Link>

          <div className="flex items-center gap-3">
            <span
              data-testid="interview-stage-indicator"
              className="font-mono text-[11.5px] font-medium text-secondary"
            >
              Tahap {session.stageIndex}/{INTERVIEW_STAGES.length} · {session.stageLabel}
            </span>

            {hasUserReply || errorMessage ? (
              <button
                type="button"
                onClick={handleRestartSession}
                disabled={isLoading}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-sm px-2 text-[12px] font-medium text-secondary transition-colors hover:bg-neutral hover:text-primary disabled:opacity-40"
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
        <div className="mx-auto flex max-w-2xl flex-col gap-4">
          {session.messages.length === 0 && isLoading ? (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2.5 self-start rounded-lg border border-outline bg-surface px-4 py-3 text-[13.5px] text-secondary shadow-[0_1px_2px_rgba(17,24,39,0.03)]"
            >
              <Loader2 className="h-4 w-4 animate-spin text-tertiary" aria-hidden="true" />
              <span>
                {cvDoc.fullName.trim()
                  ? "Membaca lembar CV Anda dan menyiapkan pertanyaan..."
                  : "Menyiapkan pertanyaan pertama wawancara CV..."}
              </span>
            </div>
          ) : null}

          {session.messages.map((msg, idx) =>
            msg.role === "assistant" ? (
              <div
                key={`msg-${idx}`}
                className="flex items-start gap-2.5 self-start sm:max-w-[88%]"
              >
                <span
                  aria-hidden="true"
                  className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-tertiary/20 bg-tertiary/10 text-tertiary"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                </span>
                <div className="rounded-lg border border-outline bg-surface px-4 py-3 text-[14px] leading-relaxed whitespace-pre-line text-primary shadow-[0_1px_2px_rgba(17,24,39,0.03)]">
                  {msg.content}
                </div>
              </div>
            ) : (
              <div
                key={`msg-${idx}`}
                className="max-w-[85%] self-end rounded-lg bg-primary px-4 py-3 text-[14px] leading-relaxed whitespace-pre-line text-on-primary shadow-[0_1px_2px_rgba(17,24,39,0.06)]"
              >
                {msg.content}
              </div>
            )
          )}

          {session.messages.length > 0 && isLoading ? (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2.5 self-start rounded-lg border border-outline bg-surface px-4 py-3 text-[13.5px] text-secondary"
            >
              <Loader2 className="h-4 w-4 animate-spin text-tertiary" aria-hidden="true" />
              <span>
                {loadingMode === "finalize"
                  ? "Menyusun ringkasan profil CV Anda..."
                  : "AI sedang menyiapkan pertanyaan berikutnya..."}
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
                  <h1 className="text-[15px] font-bold text-primary">Draf CV Siap Diterapkan</h1>
                  <p className="mt-1 text-[13.5px] leading-relaxed text-secondary">
                    {session.draftResult.summaryMessage}
                  </p>
                </div>
              </div>

              {changeSummaryItems.length > 0 ? (
                <ul className="mt-4 space-y-1.5 rounded-md border border-outline bg-neutral/70 p-3 text-[13px]">
                  {changeSummaryItems.map((item) => (
                    <li key={item.section} className="flex items-baseline justify-between gap-3">
                      <span className="font-semibold text-primary">{item.section}</span>
                      <span className="text-right text-secondary">{item.detail}</span>
                    </li>
                  ))}
                </ul>
              ) : session.draftResult.highlights.length > 0 ? (
                <ul className="mt-4 list-disc space-y-1 pl-5 text-[13px] text-secondary">
                  {session.draftResult.highlights.map((hl, idx) => (
                    <li key={`hl-${idx}`}>{hl}</li>
                  ))}
                </ul>
              ) : null}

              <p className="mt-3 text-[12px] text-secondary">
                Data CV lama Anda yang tidak dibahas tetap dipertahankan, dan perubahan ini bisa
                dibatalkan kapan saja lewat <strong>Undo (Ctrl+Z)</strong> di lembar editor.
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleApplyToCv}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-sm bg-tertiary px-4 text-[13.5px] font-semibold text-on-tertiary transition-colors hover:bg-primary focus-visible:outline-2 focus-visible:outline-tertiary"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Terapkan ke Lembar CV</span>
                </button>
                <button
                  type="button"
                  onClick={handleContinueChat}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-sm border border-outline bg-surface px-4 text-[13.5px] font-semibold text-primary transition-colors hover:bg-neutral focus-visible:outline-2 focus-visible:outline-tertiary"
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
                  disabled={isLoading || reachedTurnLimit}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-outline bg-neutral px-3 text-[12px] font-medium text-secondary transition-colors hover:border-primary/30 hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <FastForward className="h-3 w-3" aria-hidden="true" />
                  <span>Lewati</span>
                </button>

                <button
                  type="button"
                  onClick={handleFinalize}
                  disabled={isLoading || !hasUserReply}
                  className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full border px-3 text-[12px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                    session.readyToFinalize || reachedTurnLimit
                      ? "border-tertiary bg-tertiary text-on-tertiary hover:bg-primary"
                      : "border-tertiary/40 bg-tertiary/10 text-tertiary hover:bg-tertiary hover:text-on-tertiary"
                  }`}
                >
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  <span>Selesai &amp; Susun CV</span>
                </button>
              </div>

              {reachedTurnLimit ? (
                <span className="text-[11.5px] font-medium text-warning">
                  Batas sesi tercapai — klik Selesai &amp; Susun CV.
                </span>
              ) : null}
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
                  ? "Pilih Terapkan ke Lembar CV atau Lanjut Edit di Chat..."
                  : reachedTurnLimit
                    ? "Klik Selesai & Susun CV untuk menyusun lembar CV Anda..."
                    : "Ketik jawaban Anda... (Enter untuk kirim)"
              }
              className="max-h-40 min-h-[44px] flex-1 resize-none rounded-md border border-outline bg-neutral px-3.5 py-2.5 text-[14px] leading-snug text-primary placeholder:text-[#6b7280] focus:border-tertiary focus:bg-surface focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
            />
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
