export function SignInPrompt({ title, text, returnTo }: { title: string; text: string; returnTo: string }) {
  return (
    <div className="mx-4 mt-10 rounded-2xl border border-line bg-panel p-6 text-center md:mx-auto md:max-w-md">
      <h1 className="text-xl font-bold">{title}</h1>
      <p className="mt-2 text-sm text-muted">{text}</p>
      <div className="mt-5 flex justify-center gap-2">
        <a href={`/auth/login?returnTo=${encodeURIComponent(returnTo)}`} className="rounded-xl bg-accent px-5 py-2.5 font-semibold text-ink">
          Sign in
        </a>
        <a href={`/auth/login?screen_hint=signup&returnTo=${encodeURIComponent(returnTo)}`} className="rounded-xl border border-line px-5 py-2.5 font-semibold">
          Create account
        </a>
      </div>
    </div>
  );
}
