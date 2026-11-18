export const MAX_ATS_FILE_BYTES = 5 * 1024 * 1024;
const PARSE_TIMEOUT_MS = 10_000;

export interface ExtractableCvFile {
  name: string;
  size: number;
  type: string;
  arrayBuffer: () => Promise<ArrayBuffer>;
}

export type CvFileExtractionResult =
  | {
      ok: true;
      text: string;
      fileType: "pdf" | "docx";
      isLikelyScannedPdf: boolean;
    }
  | {
      ok: false;
      error: string;
    };

interface PdfTextItem {
  str?: string;
}

interface PdfPageLike {
  getTextContent: () => Promise<{ items: PdfTextItem[] }>;
}

interface PdfDocumentLike {
  numPages: number;
  getPage: (pageNumber: number) => Promise<PdfPageLike>;
  destroy?: () => Promise<void>;
}

interface PdfJsModuleLike {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument: (params: { data: Uint8Array }) => { promise: Promise<PdfDocumentLike> };
}

export interface ExtractorDependencies {
  pdfLoader?: () => Promise<PdfJsModuleLike>;
}

function hasPdfSignature(bytes: Uint8Array): boolean {
  return bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
}

function hasZipSignature(bytes: Uint8Array): boolean {
  return bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("PARSE_TIMEOUT")), timeoutMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function extractPdfText(
  bytes: Uint8Array,
  pdfLoader?: () => Promise<PdfJsModuleLike>
): Promise<string> {
  const pdfjs = pdfLoader
    ? await pdfLoader()
    : ((await import("pdfjs-dist")) as unknown as PdfJsModuleLike);

  if (typeof window !== "undefined" && !pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url
    ).toString();
  }

  const loadingTask = pdfjs.getDocument({ data: bytes });
  const pdfDoc = await loadingTask.promise;

  try {
    const pageTexts: string[] = [];
    for (let pageNumber = 1; pageNumber <= pdfDoc.numPages; pageNumber++) {
      const page = await pdfDoc.getPage(pageNumber);
      const content = await page.getTextContent();
      const line = content.items
        .map((item) => item.str ?? "")
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      if (line) pageTexts.push(line);
    }
    return pageTexts.join("\n").trim();
  } finally {
    if (pdfDoc.destroy) {
      await pdfDoc.destroy();
    }
  }
}

async function extractDocxText(arrayBuffer: ArrayBuffer): Promise<string> {
  const mammothModule = await import("mammoth");
  const mammoth = mammothModule.default ?? mammothModule;

  const input =
    typeof Buffer !== "undefined" ? { buffer: Buffer.from(arrayBuffer) } : { arrayBuffer };

  const result = await mammoth.extractRawText(input);
  return result.value.replace(/\r?\n{3,}/g, "\n\n").trim();
}

/**
 * Extracts plain text from local .pdf or .docx CV files completely client-side.
 */
export async function extractTextFromCvFile(
  file: ExtractableCvFile,
  deps: ExtractorDependencies = {}
): Promise<CvFileExtractionResult> {
  if (file.size <= 0) {
    return { ok: false, error: "File CV kosong atau tidak dapat dibaca." };
  }

  if (file.size > MAX_ATS_FILE_BYTES) {
    return {
      ok: false,
      error:
        "Ukuran file melebihi batas maksimal 5MB. Kompres file atau tempel teks secara manual.",
    };
  }

  const lowerName = file.name.toLowerCase();
  const isPdfName = lowerName.endsWith(".pdf") || file.type === "application/pdf";
  const isDocxName =
    lowerName.endsWith(".docx") ||
    file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

  if (!isPdfName && !isDocxName) {
    return {
      ok: false,
      error: "Format file tidak didukung. Unggah file berformat .pdf atau .docx.",
    };
  }

  try {
    const arrayBuffer = await file.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);

    if (isPdfName) {
      if (!hasPdfSignature(bytes)) {
        return {
          ok: false,
          error: "File PDF tidak valid atau rusak. Pastikan file benar-benar berformat PDF.",
        };
      }
      const text = await withTimeout(extractPdfText(bytes, deps.pdfLoader), PARSE_TIMEOUT_MS);
      return {
        ok: true,
        text,
        fileType: "pdf",
        isLikelyScannedPdf: text.trim().length < 30,
      };
    }

    if (!hasZipSignature(bytes)) {
      return {
        ok: false,
        error: "File DOCX tidak valid atau rusak. Pastikan file berformat .docx (bukan .doc lama).",
      };
    }

    const text = await withTimeout(extractDocxText(arrayBuffer), PARSE_TIMEOUT_MS);
    return {
      ok: true,
      text,
      fileType: "docx",
      isLikelyScannedPdf: false,
    };
  } catch (error) {
    if (error instanceof Error && error.message === "PARSE_TIMEOUT") {
      return {
        ok: false,
        error:
          "Proses pembacaan file melebihi batas waktu 10 detik. Silakan tempel teks CV secara manual.",
      };
    }
    return {
      ok: false,
      error:
        "Gagal mengekstrak teks dari file CV. Coba ekspor ulang file Anda atau tempel teks secara manual.",
    };
  }
}
