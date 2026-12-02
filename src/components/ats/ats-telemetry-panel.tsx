"use client";

import { useMemo } from "react";
import Link from "next/link";
import { Sparkles, Wand2 } from "lucide-react";
import { AtsBadge, Button, DossierCard, Textarea } from "@/components/ui";
import { evaluateAtsScore, getAtsScoreVariant, type AtsSeverity } from "@/lib/ats-scorer";
import type { CvDocument } from "@/lib/cv-schema";

export interface AtsTelemetryPanelProps {
  cvInput: CvDocument | string;
  jobDescription: string;
  onJobDescriptionChange: (value: string) => void;
  title?: string;
  compact?: boolean;
  /** Optional contextual action triggered when weak verbs, missing metrics, or JD gaps are detected. */
  onOptimizeWeakBullet?: () => void;
  /** Shows a direct CTA launching /wawancara (preserving active JD in store) to close ATS gaps. */
  showInterviewAction?: boolean;
}

const BREAKDOWN_ITEMS: Array<{
  key: "completeness" | "impactMetrics" | "actionVerbs" | "keywordMatch" | "formatting";
  label: string;
  max: number;
}> = [
  { key: "completeness", label: "Kelengkapan", max: 30 },
  { key: "impactMetrics", label: "Metrik Dampak", max: 20 },
  { key: "actionVerbs", label: "Kata Kerja Aktif", max: 15 },
  { key: "keywordMatch", label: "Kata Kunci", max: 25 },
  { key: "formatting", label: "Format ATS", max: 10 },
];

function getWarningStyle(severity: AtsSeverity): string {
  if (severity === "error") return "border-error/40 bg-error/5 text-error";
  if (severity === "warn") return "border-warning/40 bg-warning/5 text-warning";
  return "border-tertiary/40 bg-tertiary/5 text-tertiary";
}

/**
 * Real-time deterministic ATS score, breakdown metrics, keyword gaps, and Indonesian advice.
 */
export function AtsTelemetryPanel({
  cvInput,
  jobDescription,
  onJobDescriptionChange,
  title = "Skor & Diagnostik ATS",
  compact = false,
  onOptimizeWeakBullet,
  showInterviewAction = false,
}: AtsTelemetryPanelProps) {
  const result = useMemo(
    () => evaluateAtsScore(cvInput, jobDescription),
    [cvInput, jobDescription]
  );

  const hasActionableGap =
    result.missingKeywords.length > 0 ||
    result.warnings.some(
      (w) =>
        w.id === "missing-metrics" ||
        w.id === "weak-verbs" ||
        w.id === "keyword-gaps" ||
        w.id === "short-summary"
    );

  return (
    <DossierCard
      title={title}
      description="Penilaian deterministik di browser Anda — data CV tetap privat."
      action={
        <AtsBadge variant={getAtsScoreVariant(result.score)}>ATS {result.score}/100</AtsBadge>
      }
    >
      <div className="space-y-5">
        <div
          className={`grid grid-cols-2 gap-2.5 ${compact ? "sm:grid-cols-3" : "sm:grid-cols-5"}`}
        >
          {BREAKDOWN_ITEMS.map((item) => (
            <div
              key={item.key}
              className="rounded-sm border border-outline bg-surface-subtle p-2.5 text-center"
            >
              <p className="text-[11px] font-semibold tracking-[0.02em] text-secondary">
                {item.label}
              </p>
              <p className="tabular-metric mt-1 font-mono text-sm font-medium text-primary">
                {result.breakdown[item.key]}/{item.max}
              </p>
            </div>
          ))}
        </div>

        <Textarea
          label="Deskripsi Lowongan Target (Opsional)"
          placeholder="Tempel kualifikasi atau deskripsi pekerjaan yang Anda incar untuk mencocokkan kata kunci ATS..."
          rows={3}
          value={jobDescription}
          onChange={(e) => onJobDescriptionChange(e.target.value)}
        />

        {result.matchedKeywords.length > 0 || result.missingKeywords.length > 0 ? (
          <div className="space-y-3">
            {result.matchedKeywords.length > 0 ? (
              <div>
                <p className="mb-1.5 text-[12px] font-semibold text-tertiary">
                  Kata Kunci Cocok ({result.matchedKeywords.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {result.matchedKeywords.map((kw) => (
                    <span
                      key={`m-${kw}`}
                      className="rounded-full border border-tertiary/30 bg-tertiary/10 px-2.5 py-0.5 font-mono text-[12px] text-tertiary"
                    >
                      {kw}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {result.missingKeywords.length > 0 ? (
              <div>
                <p className="mb-1.5 text-[12px] font-semibold text-warning">
                  Kata Kunci Belum Tercantum ({result.missingKeywords.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {result.missingKeywords.map((kw) => (
                    <span
                      key={`miss-${kw}`}
                      className="rounded-full border border-warning/30 bg-warning/10 px-2.5 py-0.5 font-mono text-[12px] text-warning"
                    >
                      {kw}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {hasActionableGap && (onOptimizeWeakBullet || showInterviewAction) ? (
          <div
            data-testid="ats-actionable-gaps"
            className="space-y-2 rounded-sm border border-tertiary/30 bg-tertiary/5 p-3"
          >
            <p className="text-[12px] font-semibold text-primary">
              Tutup Celah Skor ATS Secara Langsung
            </p>
            <div className="flex flex-wrap gap-2">
              {onOptimizeWeakBullet ? (
                <Button
                  variant="secondary"
                  data-testid="ats-optimize-weak-bullet-button"
                  onClick={onOptimizeWeakBullet}
                  className="min-h-[40px] gap-1.5 text-[12.5px]"
                >
                  <Wand2 className="h-3.5 w-3.5 text-tertiary" aria-hidden="true" />
                  <span>Perbaiki Poin dengan AI</span>
                </Button>
              ) : null}
              {showInterviewAction ? (
                <Link
                  href="/wawancara"
                  data-testid="ats-open-interview-link"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-sm bg-primary px-3 text-[12.5px] font-semibold text-on-primary transition-colors hover:bg-tertiary focus-visible:outline-2 focus-visible:outline-tertiary"
                >
                  <Sparkles className="h-3.5 w-3.5 text-emerald-on-dark" aria-hidden="true" />
                  <span>Optimalkan via Wawancara AI</span>
                </Link>
              ) : null}
            </div>
          </div>
        ) : null}

        {result.warnings.length > 0 ? (
          <ul className="space-y-2" aria-label="Saran perbaikan ATS">
            {result.warnings.map((warning) => (
              <li
                key={warning.id}
                className={`rounded-sm border px-3 py-2 text-[13px] font-medium ${getWarningStyle(warning.severity)}`}
              >
                {warning.message}
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-sm border border-tertiary/40 bg-tertiary/5 px-3 py-2 text-[13px] font-medium text-tertiary">
            Struktur dan kata kunci CV Anda sudah sangat baik untuk sistem ATS.
          </p>
        )}
      </div>
    </DossierCard>
  );
}
