export type AiRewriteSection = "experiences" | "projects" | "organizations";

export interface AiRewriteTarget {
  section: AiRewriteSection;
  itemId: string;
  bulletIndex: number;
  role: string;
  rawText: string;
}
