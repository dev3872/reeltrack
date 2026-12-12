"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  /** Path on this site, e.g. /title/tv/95396/episode/s2e5 */
  path: string;
  /** Short line that goes before the link, e.g. "Severance S2 E5 on ReelTrack" */
  text: string;
  title?: string;
  variant?: "button" | "primary" | "icon" | "pill";
  label?: string;
  className?: string;
};

const ShareIcon = ({ className = "h-5 w-5" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className} aria-hidden>
    <path d="M12 15V3M7 8l5-5 5 5M5 13v7h14v-7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

function targets(url: string, text: string) {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(text);
  return [
    { name: "WhatsApp", href: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, color: "#25D366", icon: <WaIcon /> },
    { name: "Telegram", href: `https://t.me/share/url?url=${u}&text=${t}`, color: "#2AABEE", icon: <TgIcon /> },
    { name: "X", href: `https://twitter.com/intent/tweet?text=${t}&url=${u}`, color: "#e7e7ea", icon: <XIcon /> },
    { name: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${u}`, color: "#1877F2", icon: <FbIcon /> },
  ];
}

export function ShareButton({ path, text, title, variant = "button", label = "Share", className = "" }: Props) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [canNative, setCanNative] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState(path);

  useEffect(() => {
    setUrl(new URL(path, window.location.origin).toString());
    setCanNative(typeof navigator !== "undefined" && typeof navigator.share === "function");
  }, [path]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    sheet.current?.querySelector<HTMLElement>("a,button")?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function native() {
    try {
      await navigator.share({ title: title ?? text, text, url });
      setOpen(false);
    } catch {
      /* cancelled */
    }
  }

  const trigger =
    variant === "icon" ? (
      <button onClick={() => setOpen(true)} aria-label={label} className={`flex h-10 items-center rounded-lg px-2.5 text-muted hover:text-white ${className}`}>
        <ShareIcon />
      </button>
    ) : variant === "pill" ? (
      <button onClick={() => setOpen(true)} className={`flex h-9 items-center gap-1.5 rounded-full border border-line px-3.5 text-sm font-semibold hover:border-white/40 ${className}`}>
        <ShareIcon className="h-4 w-4" /> {label}
      </button>
    ) : variant === "primary" ? (
      <button onClick={() => setOpen(true)} className={`flex h-12 items-center justify-center gap-2 rounded-xl bg-accent px-5 font-bold text-ink ${className}`}>
        <ShareIcon className="h-[18px] w-[18px]" /> {label}
      </button>
    ) : (
      <button onClick={() => setOpen(true)} className={`flex h-12 items-center justify-center gap-2 rounded-xl border border-line bg-panel px-5 font-semibold hover:border-white/40 ${className}`}>
        <ShareIcon className="h-[18px] w-[18px]" /> {label}
      </button>
    );

  return (
    <>
      {trigger}
      {open && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 md:items-center" onClick={() => setOpen(false)}>
          <div
            ref={sheet}
            role="dialog"
            aria-modal="true"
            aria-label="Share"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl border border-line bg-ink p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:rounded-3xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-display text-lg font-semibold">Share</h2>
                <p className="mt-0.5 line-clamp-2 text-sm text-muted">{text}</p>
              </div>
              <button onClick={() => setOpen(false)} aria-label="Close" className="-mr-2 -mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted hover:text-white">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5" aria-hidden>
                  <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            <div className="mt-5 grid grid-cols-4 gap-2">
              {targets(url, text).map((t) => (
                <a key={t.name} href={t.href} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)} className="flex flex-col items-center gap-2 rounded-2xl py-2 text-xs font-medium hover:bg-panel">
                  <span className="flex h-14 w-14 items-center justify-center rounded-full" style={{ background: t.color, color: t.name === "X" ? "#0b0b10" : "#fff" }}>
                    {t.icon}
                  </span>
                  {t.name}
                </a>
              ))}
            </div>

            <div className="mt-4 flex items-center gap-2 rounded-2xl border border-line bg-panel p-1.5 pl-3">
              <span className="min-w-0 flex-1 truncate text-sm text-muted">{url.replace(/^https?:\/\//, "")}</span>
              <button onClick={copy} className={`h-10 shrink-0 rounded-xl px-4 text-sm font-bold transition ${copied ? "bg-white text-ink" : "bg-accent text-ink"}`}>
                {copied ? "Copied" : "Copy link"}
              </button>
            </div>

            {canNative && (
              <button onClick={native} className="mt-2 h-11 w-full rounded-xl border border-line text-sm font-semibold hover:border-white/40">
                More apps…
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}

// Generic glyphs on each app's colour (no hand-drawn brand logos).
function WaIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M4 20l1.3-4A8 8 0 1 1 8 18.7L4 20Z" strokeLinejoin="round" />
    </svg>
  );
}
function TgIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M21 4 3 11l6 2 2 6 3-4 5 4 2-15Z" strokeLinejoin="round" />
      <path d="m9 13 8-6" strokeLinecap="round" />
    </svg>
  );
}
function XIcon() {
  return <span className="text-xl font-bold leading-none">X</span>;
}
function FbIcon() {
  return <span className="font-display text-2xl font-bold leading-none">f</span>;
}
