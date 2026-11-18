"use client";

import { useId, useState, type ChangeEvent } from "react";
import { AlertBanner, Button } from "@/components/ui";
import { PHOTO_MAX_DATA_URL_LENGTH } from "@/lib/cv-schema";

export interface PhotoUploadFieldProps {
  photoDataUrl?: string;
  onChange: (nextPhotoUrl: string) => void;
}

const ALLOWED_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/jpg"]);

/**
 * Optional local PNG/JPEG profile photo uploader exclusively for the Modern ATS template.
 */
export function PhotoUploadField({ photoDataUrl, onChange }: PhotoUploadFieldProps) {
  const inputId = useId();
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = event.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      setError("Format foto harus PNG atau JPEG (JPG).");
      return;
    }

    if (file.size > 400 * 1024) {
      setError("Ukuran foto maksimal 400KB agar ekspor DOCX tetap ringan.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      if (result.length > PHOTO_MAX_DATA_URL_LENGTH) {
        setError("Ukuran data foto melebihi batas maksimal 400KB.");
        return;
      }
      onChange(result);
    };
    reader.onerror = () => {
      setError("Gagal membaca file foto dari perangkat Anda.");
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-2 rounded-sm border border-outline bg-surface-subtle p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={inputId} className="text-[13px] font-semibold text-primary">
          Unggah Foto Profil (Opsional · Modern ATS)
        </label>
        {photoDataUrl ? (
          <Button variant="ghost" onClick={() => onChange("")}>
            Hapus Foto
          </Button>
        ) : null}
      </div>

      <input
        id={inputId}
        type="file"
        accept="image/png,image/jpeg"
        onChange={handleFileChange}
        className="block min-h-[44px] w-full cursor-pointer text-sm text-secondary file:mr-3 file:min-h-[44px] file:cursor-pointer file:rounded-sm file:border file:border-outline file:bg-surface file:px-3 file:text-[13px] file:font-semibold file:text-primary"
      />
      <p className="text-[12px] text-secondary">
        Disarankan rasio 1:1 (PNG/JPG maks. 400KB). Template Harvard otomatis menyembunyikan foto.
      </p>
      {error ? <AlertBanner variant="error">{error}</AlertBanner> : null}
    </div>
  );
}
