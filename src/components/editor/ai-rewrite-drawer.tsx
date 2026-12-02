"use client";

import { useEffect, useRef, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { AlertBanner, AtsBadge, Button, DossierCard, Input } from "@/components/ui";
import type { CvLocale } from "@/lib/cv-schema";
import type { AiRewriteMode, AiRewriteTarget } from "./types";
import { useDialogA11y } from "./use-dialog-a11y";

const BYOK_SESSION_KEY = "aksara-cv-byok-key";

const REWRITE_MODE_OPTIONS: Array<{ value: AiRewriteMode; label: string }> = [
  { value: "balanced", label: "Seimbang" },
  { value: "concise_one_line", label: "Ringkas 1 Baris" },
  { value: "star_impact", label: "Dampak STAR" },
  { value: "keyword_align", label: "Kata Kunci" },
];

interface RewriteResultState {
  requestKey: string;
  suggestions: string[];
  source: "gemini" | "fallback" | null;
  error: string | null;
}

export interface AiRewriteDrawerProps {
  target: AiRewriteTarget | null;
  cvLocale?: CvLocale;
  targetKeywords: string[];
  onApplySuggestion: (target: AiRewriteTarget, suggestion: string) => void;
  onClose: () => void;
}

/**
 * Interactive locale-aware AI Co-Writer modal with rewrite mode controls,
 * optional session-only BYOK key, and deterministic local fallback support.
 * Typing into the BYOK input only persists locally and never triggers a network fetch per keystroke.
 */
export function AiRewriteDrawer({
  target,
  cvLocale = "id",
  targetKeywords,
  onApplySuggestion,
  onClose,
}: AiRewriteDrawerProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [byokKey, setByokKey] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    return window.sessionStorage.getItem(BYOK_SESSION_KEY) ?? "";
  });
  const byokKeyRef = useRef(byokKey);
  const targetIdentity = target ? `${target.section}:${target.itemId}:${target.bulletIndex}` : "";
  const [modeSelection, setModeSelection] = useState<{ targetId: string; mode: AiRewriteMode }>({
    targetId: "",
    mode: "balanced",
  });
  const mode: AiRewriteMode =
    modeSelection.targetId === targetIdentity
      ? modeSelection.mode
      : (target?.initialMode ?? "balanced");
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [resultState, setResultState] = useState<RewriteResultState>({
    requestKey: "",
    suggestions: [],
    source: null,
    error: null,
  });

  const activeKey = target
    ? `${targetIdentity}:${target.rawText}:${cvLocale}:${mode}:${refreshNonce}`
    : "";

  const handleByokChange = (value: string) => {
    setByokKey(value);
    byokKeyRef.current = value;
    if (typeof window !== "undefined") {
      if (value.trim()) {
        window.sessionStorage.setItem(BYOK_SESSION_KEY, value.trim());
      } else {
        window.sessionStorage.removeItem(BYOK_SESSION_KEY);
      }
    }
  };

  useDialogA11y({
    open: Boolean(target),
    containerRef: panelRef,
    onClose,
  });

  useEffect(() => {
    if (!target) return;

    const controller = new AbortController();
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    const activeByok = byokKeyRef.current.trim();
    if (activeByok) {
      headers["x-gemini-api-key"] = activeByok;
    }

    fetch("/api/ai/rewrite", {
      method: "POST",
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        role: target.role,
        rawText: target.rawText,
        targetKeywords: targetKeywords.slice(0, 15),
        cvLocale,
        section: target.section,
        mode,
      }),
    })
      .then(async (response) => {
        const data = (await response.json()) as {
          suggestions?: string[];
          source?: "gemini" | "fallback";
          error?: string;
        };

        if (controller.signal.aborted) return;

        if (!response.ok || !data.suggestions) {
          setResultState({
            requestKey: activeKey,
            suggestions: [],
            source: null,
            error: data.error ?? "Gagal memuat saran penulisan AI.",
          });
          return;
        }

        setResultState({
          requestKey: activeKey,
          suggestions: data.suggestions,
          source: data.source ?? "fallback",
          error: null,
        });
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setResultState({
          requestKey: activeKey,
          suggestions: [],
          source: null,
          error: "Gagal terhubung ke endpoint AI. Coba lagi beberapa saat.",
        });
      });

    return () => {
      controller.abort();
    };
  }, [target, activeKey, targetKeywords, cvLocale, mode]);

  if (!target) return null;

  const isLoading = resultState.requestKey !== activeKey;
  const { suggestions, source, error } = isLoading
    ? { suggestions: [], source: null, error: null }
    : resultState;
  const localeLabel = cvLocale === "en" ? "English" : "Bahasa Indonesia";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Asisten Penulisan AI ATS"
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-primary/40 p-4 sm:items-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="w-full max-w-xl rounded-lg bg-neutral shadow-xl focus:outline-none"
      >
        <DossierCard
          title={`Asisten Penulisan AI (${localeLabel})`}
          description={`Menyempurnakan poin untuk peran: ${target.role}`}
          action={
            <Button variant="ghost" onClick={onClose} aria-label="Tutup asisten AI">
              <X className="h-4 w-4" aria-hidden="true" />
              Tutup
            </Button>
          }
        >
          <div className="space-y-4">
            <div className="rounded-sm border border-outline bg-surface-subtle p-3 text-sm text-secondary">
              <span className="font-semibold text-primary">Teks awal:</span> {target.rawText}
            </div>

            <div
              role="group"
              aria-label="Gaya penulisan ulang AI"
              className="flex flex-wrap gap-1.5"
            >
              {REWRITE_MODE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={mode === opt.value}
                  onClick={() => setModeSelection({ targetId: targetIdentity, mode: opt.value })}
                  className={`min-h-[36px] rounded-full border px-3 text-[12px] font-semibold transition-colors ${
                    mode === opt.value
                      ? "border-primary bg-primary text-on-primary"
                      : "border-outline bg-surface text-secondary hover:border-primary/40 hover:text-primary"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {error ? <AlertBanner variant="error">{error}</AlertBanner> : null}

            {isLoading ? (
              <p className="text-sm font-medium text-secondary">
                Menyusun variasi kalimat pencapaian ATS ({localeLabel})...
              </p>
            ) : (
              <div className="space-y-3">
                {source ? (
                  <div className="flex items-center justify-between gap-2">
                    <AtsBadge variant={source === "gemini" ? "pass" : "neutral"}>
                      {source === "gemini" ? "Gemini AI" : "Mode Fallback Lokal"}
                    </AtsBadge>
                    <Button variant="secondary" onClick={() => setRefreshNonce((n) => n + 1)}>
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                      Buat Ulang Saran
                    </Button>
                  </div>
                ) : null}

                {suggestions.map((item, idx) => (
                  <div
                    key={`sug-${idx}`}
                    className="space-y-2 rounded-sm border border-outline bg-surface p-3"
                  >
                    <p className="text-sm leading-relaxed text-primary">{item}</p>
                    <div className="flex items-center justify-between gap-2">
                      <Button variant="primary" onClick={() => onApplySuggestion(target, item)}>
                        Terapkan Poin Ini
                      </Button>
                      <span className="tabular-metric font-mono text-[11px] text-secondary">
                        {item.length} kar.
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <details className="rounded-sm border border-outline bg-surface-subtle p-3">
              <summary className="cursor-pointer text-[13px] font-semibold text-primary">
                Pengaturan Kunci API Gemini Pribadi (Opsional / BYOK)
              </summary>
              <div className="mt-3 space-y-2.5">
                <Input
                  label="Kunci API Gemini (disimpan hanya di sessionStorage browser)"
                  type="password"
                  value={byokKey}
                  onChange={(e) => handleByokChange(e.target.value)}
                  placeholder="AIza..."
                  helperText="Kosongkan untuk menggunakan konfigurasi server atau fallback lokal."
                />
                <Button
                  variant="secondary"
                  onClick={() => setRefreshNonce((n) => n + 1)}
                  className="min-h-[38px]"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Terapkan Kunci &amp; Buat Ulang Saran
                </Button>
              </div>
            </details>
          </div>
        </DossierCard>
      </div>
    </div>
  );
}
