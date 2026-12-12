/** Building blocks for loading screens. All decorative: one "Loading…" label per screen for screen readers. */

export function Bone({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`skeleton rounded-lg ${className}`} />;
}

export function Screen({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div role="status" aria-busy="true" aria-live="polite" className={className}>
      <span className="sr-only">Loading…</span>
      {children}
    </div>
  );
}

/** A horizontal row of poster cards, like Rail. */
export function RailSkeleton({ count = 7, title = true }: { count?: number; title?: boolean }) {
  return (
    <section className="mt-8 first:mt-4">
      {title && (
        <div className="mb-3 px-4 md:px-6">
          <Bone className="h-5 w-44" />
          <Bone className="mt-2 h-3 w-60" />
        </div>
      )}
      <div className="flex gap-3 overflow-hidden px-4 md:gap-4 md:px-6">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="w-32 shrink-0 sm:w-36 md:w-40">
            <Bone className="aspect-[2/3] w-full rounded-xl" />
            <Bone className="mt-2 h-3.5 w-4/5" />
            <Bone className="mt-1.5 h-3 w-1/2" />
          </div>
        ))}
      </div>
    </section>
  );
}

/** One feed post, like LogCard. */
export function PostSkeleton({ withPoster = true }: { withPoster?: boolean }) {
  return (
    <div className="border-b border-line/60 px-4 py-4 md:px-0">
      <div className="flex items-center gap-2.5">
        <Bone className="h-9 w-9 rounded-full" />
        <Bone className="h-3.5 w-40" />
        <Bone className="ml-auto h-3 w-8" />
      </div>
      <div className="mt-3 flex gap-3">
        {withPoster && <Bone className="h-24 w-16 shrink-0" />}
        <div className="flex-1 space-y-2 pt-0.5">
          <Bone className="h-4 w-2/3" />
          <Bone className="h-3.5 w-24" />
          <Bone className="h-3.5 w-full" />
          <Bone className="h-3.5 w-5/6" />
        </div>
      </div>
      <div className="mt-3 flex gap-4">
        <Bone className="h-5 w-10" />
        <Bone className="h-5 w-10" />
      </div>
    </div>
  );
}

/** A list row with a small poster, like the diary, calendar and list pages. */
export function RowSkeleton() {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-line/60 bg-panel/40 p-2.5">
      <Bone className="h-[66px] w-11 shrink-0 rounded-md" />
      <div className="flex-1 space-y-2">
        <Bone className="h-4 w-3/5" />
        <Bone className="h-3 w-2/5" />
      </div>
    </div>
  );
}
