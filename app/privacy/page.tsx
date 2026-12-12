export const metadata = { title: "Privacy policy" };
export const dynamic = "force-static";

const h2 = "mt-8 text-lg font-semibold";
const p = "mt-2 text-sm leading-6 text-muted";
const ul = "mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-muted";

export default function Privacy() {
  return (
    <article className="mx-4 mt-8 mb-16 max-w-3xl md:mx-6">
      <h1 className="text-2xl font-bold">Privacy policy</h1>
      <p className={p}>ReelTrack and the ReelTrack Auto-track browser extension. Last updated 12 December 2026.</p>

      <h2 className={h2}>What this covers</h2>
      <p className={p}>
        This page explains what the ReelTrack Auto-track extension reads, what it sends to ReelTrack, what ReelTrack
        keeps, and how you can remove it.
      </p>

      <h2 className={h2}>What the extension reads</h2>
      <p className={p}>
        The extension works on Netflix, JioHotstar (hotstar.com and jiohotstar.com), Prime Video (primevideo.com,
        amazon.in and amazon.com), and any other site you turn on yourself with &ldquo;Track this site&rdquo;. On those
        sites it reads the title, season, episode and episode name shown for the video you play, and how far the video
        has played. It does not read anything on sites you have not turned on, and you can switch any site off in the
        extension&rsquo;s Settings.
      </p>

      <h2 className={h2}>What the extension sends</h2>
      <p className={p}>It sends data only to reeltrack.space, together with your personal ReelTrack token:</p>
      <ul className={ul}>
        <li>the title, season, episode and episode name it read</li>
        <li>which service it was (Netflix, JioHotstar, Prime Video), or the site name for a site you added</li>
        <li>how many seconds you watched, the video&rsquo;s length, and whether you finished it</li>
        <li>a random id for that play session, so the same viewing is not counted twice</li>
      </ul>
      <p className={p}>
        It does not send full page addresses, cookies, your streaming account details or anything about other sites you
        visit.
      </p>

      <h2 className={h2}>What stays in your browser</h2>
      <ul className={ul}>
        <li>
          Your token and settings, in Chrome&rsquo;s sync storage (Chrome syncs them to your other computers if Chrome
          sync is on).
        </li>
        <li>A list of the last 30 things it tracked, so the popup can show them.</li>
        <li>Up to 100 unsent viewings while you are offline, sent when you are back online.</li>
      </ul>
      <p className={p}>Removing the extension deletes this data from your browser.</p>

      <h2 className={h2}>What ReelTrack keeps</h2>
      <p className={p}>ReelTrack stores the following in its database, linked to your ReelTrack account:</p>
      <ul className={ul}>
        <li>
          each viewing: the title as the site showed it, the title ReelTrack matched it to, season, episode, site, time
          watched, video length, whether you finished it, and when
        </li>
        <li>how many times you have watched each episode or movie</li>
        <li>title corrections you made, so the same title is matched correctly next time</li>
        <li>
          a one-way hash of your token, with when it was created and last used. The token itself is never stored, so
          nobody can read it back from the database
        </li>
      </ul>
      <p className={p}>Finished titles are also added to your ReelTrack list, the same as adding them by hand.</p>

      <h2 className={h2}>Who else sees it</h2>
      <p className={p}>
        To find the right show or movie, ReelTrack looks the title up on TMDB and AniList. Those lookups send only the
        title text, never your account, your token or your viewing history. ReelTrack runs on Vercel (hosting), MongoDB
        Atlas (database) and Auth0 (sign-in), which process data only to run the service. Your data is not sold, not
        used for advertising, not used to decide creditworthiness, and not shared with anyone else.
      </p>

      <h2 className={h2}>Your choices</h2>
      <ul className={ul}>
        <li>Turn tracking off for any site, or remove a site you added, in the extension&rsquo;s Settings.</li>
        <li>Undo or correct a tracked viewing from the extension&rsquo;s popup.</li>
        <li>Change or reset a watch count on the title&rsquo;s page in ReelTrack.</li>
        <li>
          Revoke your token on your ReelTrack profile page. The extension can no longer send anything once it is
          revoked.
        </li>
        <li>
          To have your auto-track history deleted from ReelTrack, ask through the support contact on the
          extension&rsquo;s Chrome Web Store page.
        </li>
      </ul>

      <h2 className={h2}>Changes</h2>
      <p className={p}>If this policy changes, the date at the top of this page will change with it.</p>
    </article>
  );
}
