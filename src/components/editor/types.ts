export type AiRewriteSection = "experiences" | "projects" | "organizations";
export type AiRewriteMode = "balanced" | "concise_one_line" | "star_impact" | "keyword_align";

export interface AiRewriteTarget {
  section: AiRewriteSection;
  itemId: string;
  bulletIndex: number;
  role: string;
  rawText: string;
  initialMode?: AiRewriteMode;
}
