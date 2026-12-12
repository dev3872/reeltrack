import { redirect } from "next/navigation";
import { getViewer } from "@/lib/social";
import { SignInPrompt } from "@/components/SignInPrompt";
import { InstallButton } from "@/components/InstallButton";
import { Attribution } from "@/components/Attribution";

export const dynamic = "force-dynamic";
export const metadata = { title: "Account" };

export default async function AccountPage() {
  const viewer = await getViewer();
  if (viewer) redirect(`/u/${viewer.profile.handle}`);
  return (
    <>
      <SignInPrompt title="Welcome to ReelTrack" text="Sign in to keep a watch diary, follow friends and share reviews." returnTo="/" />
      <div className="mx-4 mt-6 md:mx-auto md:max-w-md">
        <InstallButton />
      </div>
      <div className="mx-4 mt-8 text-xs text-muted md:hidden">
        <Attribution />
      </div>
    </>
  );
}
