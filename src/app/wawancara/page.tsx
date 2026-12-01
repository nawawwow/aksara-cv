import type { Metadata } from "next";
import { AiInterviewStudio } from "@/components/interview";

export const metadata: Metadata = {
  title: "Wawancara AI",
  description:
    "Jawab pertanyaan wawancara karier satu per satu bersama AI untuk menyusun CV Pure Harvard ATS Anda secara bertahap di AksaraCV.",
};

export default function InterviewPage() {
  return <AiInterviewStudio />;
}
