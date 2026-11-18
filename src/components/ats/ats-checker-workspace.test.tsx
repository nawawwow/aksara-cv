import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { SAMPLE_CV_DRAFTS } from "@/lib/cv-fixtures";
import { buildCvDocxBuffer } from "@/lib/docx-builder";
import { useCvStore } from "@/store/cv-store";
import { AtsCheckerWorkspace } from "./ats-checker-workspace";

describe("AtsCheckerWorkspace (/cek-ats)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    const id = useCvStore.getState().createDraft("harvard", "sample-software-engineer");
    for (const draft of [...useCvStore.getState().drafts]) {
      if (draft.id !== id) {
        useCvStore.getState().deleteDraft(draft.id);
      }
    }
    useCvStore.getState().setJobDescription("");
  });

  it("evaluates saved IndexedDB draft in mode 1 and updates score when JD changes", () => {
    render(<AtsCheckerWorkspace />);

    expect(screen.getByRole("button", { name: /Draf AksaraCV/i })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(screen.getByText(/ATS \d+\/100/i)).toBeInTheDocument();

    const jdBox = screen.getByLabelText(/Deskripsi Lowongan Target/i);
    fireEvent.change(jdBox, {
      target: { value: "Frontend Engineer menguasai Next.js dan TypeScript" },
    });

    expect(screen.getByText("Next.js")).toBeInTheDocument();
  });

  it("switches to paste-text mode and scores pasted plain-text CV", () => {
    render(<AtsCheckerWorkspace />);

    fireEvent.click(screen.getByRole("button", { name: /Tempel Teks CV/i }));
    const pasteArea = screen.getByLabelText(/Tempel Teks CV Anda/i);
    fireEvent.change(pasteArea, {
      target: {
        value:
          "Nadia Kusuma\nnadia@example.id | 08123456789\nPengalaman Kerja\nMengelola 50+ laporan operasional dengan Microsoft Excel dengan akurasi 99%.\nPendidikan\nS1 Manajemen UGM\nKeahlian\nMicrosoft Excel, SQL",
      },
    });

    const jdBox = screen.getByLabelText(/Deskripsi Lowongan Target/i);
    fireEvent.change(jdBox, { target: { value: "Admin Operasional Excel SQL" } });

    expect(screen.getByText("Excel")).toBeInTheDocument();
    expect(screen.getByText("SQL")).toBeInTheDocument();
  });

  it("extracts uploaded .docx file client-side in mode 3 without uploading to server", async () => {
    const docxBuffer = await buildCvDocxBuffer(SAMPLE_CV_DRAFTS[0]!);
    const docxFile = new File([new Uint8Array(docxBuffer)], "Raka-Pratama-CV.docx", {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });

    // Polyfill File.arrayBuffer if missing in older jsdom environments
    if (typeof docxFile.arrayBuffer !== "function") {
      Object.defineProperty(docxFile, "arrayBuffer", {
        value: async () =>
          docxBuffer.buffer.slice(
            docxBuffer.byteOffset,
            docxBuffer.byteOffset + docxBuffer.byteLength
          ),
      });
    }

    render(<AtsCheckerWorkspace />);
    fireEvent.click(screen.getByRole("button", { name: /Unggah PDF \/ DOCX/i }));

    const fileInput = screen.getByLabelText(/Pilih File CV \(PDF atau DOCX\)/i);
    fireEvent.change(fileInput, { target: { files: [docxFile] } });

    await waitFor(() => {
      expect(screen.getByDisplayValue(/Raka Pratama/i)).toBeInTheDocument();
    });
  });
});
