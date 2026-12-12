"use client";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-4 mt-16 text-center md:mx-auto md:max-w-md">
      <h1 className="text-xl font-bold">Something went wrong</h1>
      <p className="mt-2 text-sm text-muted">{error.message || "Please try again."}</p>
      <button onClick={reset} className="mt-5 rounded-xl bg-accent px-5 py-2.5 font-semibold text-ink">
        Try again
      </button>
    </div>
  );
}
