"use client";

import Form from "next/form";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconBell, IconCalendar, IconCompass, IconHome, IconList, IconPlus, IconSearch } from "./Icons";
import { Avatar } from "./Avatar";

type NavUser = { id: string; name: string; picture: string | null; handle: string } | null;

function active(path: string, href: string) {
  return href === "/" ? path === "/" : path.startsWith(href);
}

export function Nav({ user, unread }: { user: NavUser; unread: number }) {
  const path = usePathname() || "/";
  const me = user ? `/u/${user.handle}` : "/account";
  const desktop = [
    { href: "/", label: "Home" },
    { href: "/discover", label: "Discover" },
    { href: "/list", label: "My List" },
    { href: "/calendar", label: "Calendar" },
  ];
  const badge = unread > 0 && (
    <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-ink">
      {unread > 9 ? "9+" : unread}
    </span>
  );

  return (
    <>
      {/* Desktop / tablet header */}
      <header className="top-safe sticky top-0 z-40 hidden border-b border-line/60 bg-ink/80 backdrop-blur md:block">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-6">
          <Link href="/" className="font-display text-xl font-bold tracking-tight">
            Reel<span className="text-accent">Track</span>
          </Link>
          <nav className="flex gap-1">
            {desktop.map(({ href, label }) => (
              <Link key={href} href={href} className={`rounded-full px-3 py-1.5 text-sm transition ${active(path, href) ? "bg-panel-2 text-white" : "text-muted hover:text-white"}`}>
                {label}
              </Link>
            ))}
          </nav>
          <Form action="/search" className="ml-auto hidden lg:block">
            <input
              name="q"
              placeholder="Search movies, shows, anime…"
              aria-label="Search"
              className="w-64 rounded-full border border-line bg-panel px-4 py-2 text-sm placeholder:text-muted focus:border-accent focus:outline-none"
            />
          </Form>
          {user ? (
            <div className="ml-auto flex items-center gap-2 lg:ml-0">
              <Link href="/log" className="flex h-9 items-center gap-1.5 rounded-full bg-accent px-4 text-sm font-semibold text-ink">
                <IconPlus className="h-4 w-4" /> Log
              </Link>
              <Link href="/notifications" aria-label={`Notifications${unread ? `, ${unread} new` : ""}`} className="relative flex h-10 w-10 items-center justify-center rounded-full text-muted hover:text-white">
                <IconBell />
                {badge}
              </Link>
              <Link href={me} aria-label="Your profile">
                <Avatar user={user} size={32} />
              </Link>
            </div>
          ) : (
            <a href="/auth/login" className="ml-auto rounded-full bg-accent px-4 py-1.5 text-sm font-semibold text-ink lg:ml-0">
              Sign in
            </a>
          )}
        </div>
      </header>

      {/* Mobile top bar */}
      <header className="top-safe sticky top-0 z-40 border-b border-line/60 bg-ink/85 backdrop-blur md:hidden">
        <div className="flex h-14 items-center justify-between pl-4 pr-2">
          <Link href="/" className="font-display text-xl font-bold tracking-tight">
            Reel<span className="text-accent">Track</span>
          </Link>
          <div className="flex items-center">
            <Link href="/search" aria-label="Search" className="flex h-11 w-11 items-center justify-center text-white/90">
              <IconSearch className="h-[22px] w-[22px]" />
            </Link>
            {user ? (
              <Link href="/notifications" aria-label={`Notifications${unread ? `, ${unread} new` : ""}`} className="relative flex h-11 w-11 items-center justify-center text-white/90">
                <IconBell className="h-[22px] w-[22px]" />
                {badge}
              </Link>
            ) : (
              <a href="/auth/login" className="ml-1 rounded-full bg-accent px-3 py-1.5 text-xs font-semibold text-ink">
                Sign in
              </a>
            )}
          </div>
        </div>
      </header>

      {/* Mobile bottom tab bar */}
      <nav className="bottom-safe fixed inset-x-0 bottom-0 z-40 border-t border-line/60 bg-[#0e0e14]/95 backdrop-blur md:hidden">
        <ul className="grid h-[68px] grid-cols-5 items-center">
          <Tab href="/" label="Home" on={active(path, "/")} icon={<IconHome className="h-6 w-6" />} />
          <Tab href="/discover" label="Discover" on={active(path, "/discover") || active(path, "/search")} icon={<IconCompass className="h-6 w-6" />} />
          <li className="flex justify-center">
            <Link href="/log" aria-label="Log a watch" className="flex h-[52px] w-[52px] items-center justify-center rounded-[18px] bg-accent text-ink shadow-lg shadow-accent/20">
              <IconPlus className="h-6 w-6" />
            </Link>
          </li>
          <Tab href="/calendar" label="Calendar" on={active(path, "/calendar")} icon={<IconCalendar className="h-6 w-6" />} />
          <Tab
            href={me}
            label={user ? "Profile" : "Me"}
            on={active(path, me) || active(path, "/list") || active(path, "/account")}
            icon={user ? <span className="rounded-full ring-1 ring-line"><Avatar user={user} size={24} /></span> : <IconList className="h-6 w-6" />}
          />
        </ul>
      </nav>
    </>
  );
}

function Tab({ href, label, on, icon }: { href: string; label: string; on: boolean; icon: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className={`flex flex-col items-center gap-0.5 py-1 text-[11px] ${on ? "text-accent" : "text-muted"}`}>
        {icon}
        {label}
      </Link>
    </li>
  );
}
