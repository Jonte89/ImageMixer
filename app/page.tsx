"use client";

import { useEffect, useRef, useState } from "react";
import UploadZone from "@/components/UploadZone";
import ResultPanel from "@/components/ResultPanel";
import AccountBar from "@/components/AccountBar";

export default function Home() {
  const [image1, setImage1] = useState<File | null>(null); // person
  const [image2, setImage2] = useState<File | null>(null); // garment
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Keep the latest result URL in a ref so the unmount cleanup always revokes it.
  const resultUrlRef = useRef<string | null>(null);
  useEffect(() => {
    resultUrlRef.current = resultImage;
  }, [resultImage]);
  useEffect(() => {
    return () => {
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    };
  }, []);

  const canGenerate = !isLoading && image1 !== null && image2 !== null;

  const handleGenerate = async () => {
    if (!image1 || !image2) return;

    setError(null);
    setIsLoading(true);

    // Abort AI generation after 120s so the UI never hangs forever.
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 120_000);

    try {
      const formData = new FormData();
      formData.append("image1", image1);
      formData.append("image2", image2);

      // Do NOT set Content-Type manually — the browser adds the multipart boundary.
      const res = await fetch("/api/generate", {
        method: "POST",
        body: formData,
        signal: controller.signal,
      });

      if (!res.ok) {
        let message = "Image generation failed. Please try again.";
        try {
          const data = await res.json();
          if (data?.error) message = data.error;
        } catch {
          // response wasn't JSON — keep the default message
        }
        throw new Error(message);
      }

      const blob = await res.blob();
      const imageUrl = URL.createObjectURL(blob);

      // Revoke the previous result before replacing it to avoid a Blob leak.
      setResultImage((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return imageUrl;
      });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        setError("The request timed out. AI generation took too long.");
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("An unexpected error occurred. Please try again.");
      }
    } finally {
      clearTimeout(timeout);
      setIsLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-4 sm:px-6">
      <AccountBar />

      {/* Utility bar */}
      <div className="flex items-center justify-between border-b border-ink py-2.5 text-[0.6rem] font-semibold uppercase tracking-[0.18em]">
        <span className="flex gap-4">
          <span>Stores</span>
          <span className="hidden sm:inline">Events</span>
        </span>
        <span className="text-center">AI Virtual Fitting Room</span>
        <span>Customer Care</span>
      </div>

      {/* Wordmark */}
      <header className="flex flex-col items-center gap-1 py-8 text-center">
        <span className="display-type text-5xl sm:text-6xl">Filson</span>
        <span className="micro-label text-muted">Virtual Try-On · Since 1897</span>
      </header>

      <hr className="dashed-divider" />

      {/* Intro */}
      <section className="py-8 text-center">
        <h1 className="display-type mx-auto max-w-3xl text-4xl sm:text-6xl">
          Unfailing fits,
          <br />
          rendered by AI
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-sm text-muted">
          Upload a photo of a person and a garment. We&apos;ll merge them into a
          single virtual try-on image.
        </p>
      </section>

      {/* Upload zones */}
      <section className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <UploadZone
          label="Person"
          hint="Add a person"
          file={image1}
          onSelect={setImage1}
          disabled={isLoading}
        />
        <UploadZone
          label="Garment"
          hint="Add a garment"
          file={image2}
          onSelect={setImage2}
          disabled={isLoading}
        />
      </section>

      {/* Action */}
      <div className="flex justify-center py-8">
        <button
          type="button"
          onClick={handleGenerate}
          disabled={!canGenerate}
          className="group inline-flex items-center gap-3 border-2 border-ink bg-ink px-10 py-4 text-sm font-bold uppercase tracking-[0.18em] text-cream transition-colors enabled:hover:bg-transparent enabled:hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isLoading && (
            <span
              aria-hidden
              className="h-4 w-4 animate-spin rounded-full border-2 border-cream border-t-transparent group-hover:border-ink group-hover:border-t-transparent"
            />
          )}
          {isLoading ? "Generating…" : "Generate Image"}
        </button>
      </div>

      <hr className="dashed-divider" />

      {/* Result */}
      <section className="py-8">
        <ResultPanel
          isLoading={isLoading}
          resultImage={resultImage}
          error={error}
        />
      </section>

      <footer className="mt-auto border-t border-ink py-4 text-center text-[0.6rem] font-semibold uppercase tracking-[0.18em] text-muted">
        Unfailing Goods Since 1897
      </footer>
    </div>
  );
}
