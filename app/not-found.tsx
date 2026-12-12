import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-4 mt-16 text-center">
      <h1 className="text-xl font-bold">Not found</h1>
      <p className="mt-2 text-sm text-muted">That title doesn’t exist or was removed.</p>
      <Link href="/" className="mt-5 inline-block text-accent underline">
        Back to Discover
      </Link>
    </div>
  );
}
