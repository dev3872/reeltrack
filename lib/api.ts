import "server-only";
import { NextResponse } from "next/server";
import { SocialError } from "./social";

/** Wraps a route handler: SocialError → JSON error with its status, anything else → 500. */
export async function handle(fn: () => Promise<unknown>) {
  try {
    const data = await fn();
    return NextResponse.json(data ?? { ok: true });
  } catch (e) {
    if (e instanceof SocialError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error(e);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export async function jsonBody(req: Request): Promise<Record<string, unknown>> {
  const b = await req.json().catch(() => null);
  if (!b || typeof b !== "object" || Array.isArray(b)) throw new SocialError("JSON body required");
  return b as Record<string, unknown>;
}
