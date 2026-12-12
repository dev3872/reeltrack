import Link from "next/link";

const TABS = [
  { key: "all", label: "All" },
  { key: "movie", label: "Movies" },
  { key: "tv", label: "TV Series" },
  { key: "anime", label: "Anime" },
] as const;

export type Tab = (typeof TABS)[number]["key"];

export function parseTab(v: string | string[] | undefined): Tab {
  return v === "movie" || v === "tv" || v === "anime" ? v : "all";
}

export function KindTabs({ current, base, extra = {} }: { current: Tab; base: string; extra?: Record<string, string> }) {
  return (
    <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 md:px-6">
      {TABS.map((t) => {
        const qs = new URLSearchParams({ ...extra, ...(t.key === "all" ? {} : { tab: t.key }) }).toString();
        const on = t.key === current;
        return (
          <Link
            key={t.key}
            href={`${base}${qs ? `?${qs}` : ""}`}
            scroll={false}
            className={`shrink-0 rounded-full border px-4 py-1.5 text-sm transition ${
              on ? "border-accent bg-accent text-ink font-semibold" : "border-line bg-panel text-muted hover:text-white"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </div>
  );
}
