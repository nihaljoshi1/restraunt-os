"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ImagePlus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { createClient } from "@/lib/supabase/client";
import { createImageUpload } from "@/app/(staff)/admin/menu/actions";

const MAX_BYTES = 900_000;
// Try progressively smaller versions until the file fits
const ATTEMPTS: [number, number][] = [
  [1600, 0.85],
  [1600, 0.7],
  [1200, 0.7],
  [1000, 0.6],
];

async function compress(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("This image could not be read. Use a JPEG, PNG or WebP photo.");
  }

  try {
    for (const [edge, quality] of ATTEMPTS) {
      const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);

      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Image processing is not available here.");
      ctx.fillStyle = "#ffffff"; // JPEG has no transparency
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", quality)
      );
      if (blob && blob.size <= MAX_BYTES) return blob;
    }
  } finally {
    bitmap.close();
  }

  throw new Error("This photo is too detailed to compress. Try a different one.");
}

export function ImageField({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (url: string | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    setError(null);
    setBusy(true);
    try {
      if (!file.type.startsWith("image/")) {
        throw new Error("Please choose an image file.");
      }

      const blob = await compress(file);
      const prepared = await createImageUpload(blob.size);
      if (!prepared.ok) throw new Error(prepared.message);

      const supabase = createClient();
      const { error: uploadError } = await supabase.storage
        .from("menu-images")
        .uploadToSignedUrl(prepared.path, prepared.token, blob, {
          contentType: "image/jpeg",
        });
      if (uploadError) throw new Error("Upload failed. Try again.");

      onChange(prepared.publicUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed. Try again.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div>
      <span className="text-sm font-medium">Photo</span>
      <div className="mt-1 flex items-center gap-4">
        <div className="relative size-28 shrink-0 overflow-hidden rounded-btn border border-line bg-raised">
          {value ? (
            <Image
              src={value}
              alt="Photo preview"
              fill
              sizes="112px"
              className="object-cover"
            />
          ) : (
            <div className="flex size-full items-center justify-center text-muted">
              <ImagePlus aria-hidden className="size-8" />
            </div>
          )}
        </div>

        <div className="space-y-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
            }}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
            >
              {busy ? "Uploading..." : value ? "Replace photo" : "Upload photo"}
            </Button>
            {value && (
              <Button variant="ghost" disabled={busy} onClick={() => onChange(null)}>
                Remove
              </Button>
            )}
          </div>
          <p className="text-xs text-muted">
            JPEG, PNG or WebP. Resized automatically. A centered, well lit
            photo on a plain background works best.
          </p>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-2 text-sm text-s-late">
          {error}
        </p>
      )}
    </div>
  );
}