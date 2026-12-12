export const metadata = { title: "Offline" };
export const dynamic = "force-static";

export default function Offline() {
  return (
    <div className="mx-4 mt-16 text-center">
      <h1 className="text-xl font-bold">You’re offline</h1>
      <p className="mt-2 text-sm text-muted">Reconnect to see the latest releases. Pages you opened recently still work.</p>
    </div>
  );
}
