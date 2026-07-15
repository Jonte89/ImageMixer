"use client";

import { useEffect, useRef, useState } from "react";

const ACCEPTED_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/png",
];
const ACCEPT_ATTR = ".jpg,.jpeg,.webp,.png";

type UploadZoneProps = {
  label: string;
  hint: string;
  file: File | null;
  onSelect: (file: File | null) => void;
  disabled?: boolean;
};

export default function UploadZone({
  label,
  hint,
  file,
  onSelect,
  disabled = false,
}: UploadZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  // Build (and clean up) a preview object URL whenever the selected file changes.
  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const handleFile = (candidate: File | undefined) => {
    if (!candidate) return;
    if (!ACCEPTED_TYPES.includes(candidate.type)) {
      setLocalError("Use a .jpg, .jpeg, .webp or .png image.");
      return;
    }
    setLocalError(null);
    onSelect(candidate);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (disabled) return;
    handleFile(e.dataTransfer.files?.[0]);
  };

  const clear = (e: React.MouseEvent) => {
    e.stopPropagation();
    setLocalError(null);
    onSelect(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="micro-label text-ink/80">{label}</span>

      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-label={`Upload ${label}`}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !disabled) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={[
          "group relative flex aspect-[4/5] w-full cursor-pointer items-center justify-center overflow-hidden border-2 border-ink transition-colors",
          dragging ? "bg-cream-deep" : "bg-transparent",
          disabled ? "cursor-not-allowed opacity-60" : "hover:bg-cream-deep",
        ].join(" ")}
      >
        {preview ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={preview}
              alt={`${label} preview`}
              className="h-full w-full object-cover"
            />
            <button
              type="button"
              onClick={clear}
              disabled={disabled}
              className="absolute right-2 top-2 border-2 border-ink bg-cream px-2 py-1 text-[0.6rem] font-bold uppercase tracking-widest text-ink transition-colors hover:bg-ink hover:text-cream"
            >
              Remove
            </button>
          </>
        ) : (
          <div className="flex flex-col items-center gap-2 px-6 text-center">
            <span className="display-type text-4xl text-ink/25">+</span>
            <span className="micro-label text-muted">{hint}</span>
            <span className="text-[0.65rem] uppercase tracking-widest text-muted/70">
              Drag &amp; drop or click
            </span>
          </div>
        )}
      </div>

      {localError && (
        <span className="text-[0.7rem] font-semibold uppercase tracking-wide text-red-700">
          {localError}
        </span>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_ATTR}
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
        disabled={disabled}
      />
    </div>
  );
}
