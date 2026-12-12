import { getUserId } from "@/lib/auth0";
import { calendarEvents, feedToken } from "@/lib/calendar";
import { SITE_URL } from "@/lib/seo";
import { SignInPrompt } from "@/components/SignInPrompt";
import { CalendarView } from "@/components/CalendarView";

export const dynamic = "force-dynamic";
export const metadata = { title: "Calendar" };

export default async function CalendarPage() {
  const userId = await getUserId();
  if (!userId) {
    return <SignInPrompt title="Your release calendar" text="Sign in and add titles to your list — upcoming episodes and release dates show up here." returnTo="/calendar" />;
  }
  const [{ events, tracked }, token] = await Promise.all([calendarEvents(userId), feedToken(userId).catch(() => null)]);
  const feedUrl = token ? `${SITE_URL}/cal/${token}.ics` : null;
  return <CalendarView events={events} tracked={tracked} feedUrl={feedUrl} />;
}
