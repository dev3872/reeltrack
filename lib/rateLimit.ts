// Per-visitor limit on page loads, kept in this server's memory.
// Render's free plan runs one instance, so one in-memory table covers every visitor.
// It resets when the server restarts, which is fine: it only has to slow a scraper down.

const WINDOW_MS = 60_000; // one minute
const MAX_PER_WINDOW = 40; // page loads a visitor may make in that minute
const MAX_TRACKED = 5_000; // cap on remembered visitors, so memory stays small

type Bucket = { start: number; count: number };
const buckets = new Map<string, Bucket>();

// Render sits behind a proxy, so the visitor's address is the first entry of x-forwarded-for.
export function clientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}

// Returns how many seconds the visitor should wait, or 0 if the page load is allowed.
export function retryAfter(ip: string, now = Date.now()): number {
  let b = buckets.get(ip);
  if (!b || now - b.start >= WINDOW_MS) {
    if (!b && buckets.size >= MAX_TRACKED) {
      // Drop windows that have already ended; if still full, drop the oldest entry.
      for (const [key, v] of buckets) if (now - v.start >= WINDOW_MS) buckets.delete(key);
      if (buckets.size >= MAX_TRACKED) buckets.delete(buckets.keys().next().value as string);
    }
    b = { start: now, count: 0 };
    buckets.set(ip, b);
  }
  b.count += 1;
  if (b.count <= MAX_PER_WINDOW) return 0;
  return Math.max(1, Math.ceil((b.start + WINDOW_MS - now) / 1000));
}
