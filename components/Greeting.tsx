"use client";

import { useEffect, useState } from "react";

/** "Good evening, Kami" in the viewer's own time zone. */
export function Greeting({ name }: { name: string }) {
  const [part, setPart] = useState<string | null>(null);
  useEffect(() => {
    const h = new Date().getHours();
    setPart(h < 5 ? "Up late" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening");
  }, []);
  return (
    <h1 className="font-display text-[26px] font-semibold tracking-tight md:text-3xl">
      {part ? `${part}, ${name}` : `Hi, ${name}`}
    </h1>
  );
}
