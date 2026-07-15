"use client";

type ResultPanelProps = {
  isLoading: boolean;
  resultImage: string | null;
  error: string | null;
};

export default function ResultPanel({
  isLoading,
  resultImage,
  error,
}: ResultPanelProps) {
  return (
    <div className="flex min-h-[24rem] w-full items-center justify-center border-2 border-ink bg-cream-deep/40 p-6">
      {isLoading ? (
        <div className="flex flex-col items-center gap-5">
          <span
            aria-hidden
            className="h-10 w-10 animate-spin rounded-full border-2 border-ink border-t-transparent"
          />
          <span className="micro-label text-muted">Generating your fit…</span>
        </div>
      ) : error ? (
        <div className="max-w-md border-2 border-red-700 bg-red-50 px-6 py-5 text-center">
          <p className="micro-label text-red-700">Something went wrong</p>
          <p className="mt-2 text-sm text-red-800">{error}</p>
        </div>
      ) : resultImage ? (
        <figure className="flex w-full flex-col items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={resultImage}
            alt="Generated virtual try-on result"
            className="max-h-[36rem] w-auto max-w-full border-2 border-ink object-contain"
          />
          <figcaption className="micro-label text-muted">
            Your virtual try-on
          </figcaption>
        </figure>
      ) : (
        <p className="display-type text-center text-4xl text-ink/20 sm:text-6xl">
          Your fit
          <br />
          appears here
        </p>
      )}
    </div>
  );
}
