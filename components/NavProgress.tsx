"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * Thin orange bar at the top of the screen from the moment an internal link or search is tapped
 * until the new page arrives. Covers in-page navigations (season tabs, review sorting) that
 * don't show a full loading skeleton.
 */
export function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [active, setActive] = useState(false);

  // New route rendered → done.
  useEffect(() => setActive(false), [pathname, search]);

  useEffect(() => {
    const start = () => setActive(true);
    // Capture phase: Next's <Link> calls preventDefault() during bubbling, so listen before it.
    function onClick(e: MouseEvent) {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const target = e.target as Element | null;
      const a = target?.closest?.("a");
      // A button inside a link (e.g. quick-add on a poster) handles the tap itself.
      if (a && target?.closest("button") && a.contains(target.closest("button"))) return;
      if (!a || !a.href || a.hasAttribute("download")) return;
      if (a.target && a.target !== "_self") return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname.startsWith("/auth/") || url.pathname.startsWith("/api/")) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return; // same page or #hash
      start();
    }
    function onSubmit(e: SubmitEvent) {
      const f = e.target as HTMLFormElement;
      if ((f.getAttribute("method") || "get").toLowerCase() !== "get" || !f.getAttribute("action")) return;
      if (new URL(f.action, window.location.href).origin === window.location.origin) start();
    }
    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit, true);
    window.addEventListener("popstate", start);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", onSubmit, true);
      window.removeEventListener("popstate", start);
    };
  }, []);

  // Never get stuck (e.g. a navigation that was cancelled).
  useEffect(() => {
    if (!active) return;
    const t = setTimeout(() => setActive(false), 15000);
    return () => clearTimeout(t);
  }, [active]);

  if (!active) return null;
  return (
    <div data-nav-progress className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-[3px]" aria-hidden>
      <div className="h-full origin-left bg-accent shadow-[0_0_8px_#ff6a3d]" style={{ animation: "navprogress 6s cubic-bezier(.1,.8,.2,1) forwards" }} />
    </div>
  );
}
