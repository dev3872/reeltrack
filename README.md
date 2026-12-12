# ReelTrack: movies, TV series and anime tracker

Shows what's out now, what's airing and what's coming, plus a personal watchlist with episode progress, ratings and a release calendar.

- **Next.js 16** (App Router, TypeScript, Tailwind CSS v4)
- **Auth0** for sign-in (`@auth0/nextjs-auth0` v4)
- **MongoDB** for each user's list (official `mongodb` driver)
- **TMDB** for movies and TV, **AniList** for anime (both free)
- **Installable PWA** that can be packaged as an **Android app** (Trusted Web Activity)

```
app/
  page.tsx                    Home: greeting, Up next (+1 ep), Following/Everyone feed (Discover when signed out)
  discover/                   Search, Movies/TV/Anime tabs, trending with people you follow, quick-add on posters
  title/[kind]/[id]/          Details, Log & rate, ReelTrack rating, friends' activity, reviews
  log/                        "What did you watch?" picker + /log/[kind]/[id] rate & review form
  review/[id]/                A post with likes, threaded comments and replies
  u/[handle]/                 Profile: stats, 12-week activity, top rated, diary, reviews
  notifications/              Likes, comments, replies and new followers
  list/  calendar/  search/   Your list, release calendar, search
  api/…                       feed, logs, comments, likes, follow, me, watchlist
lib/  social.ts (profiles, follows, logs, likes, comments, notifications)  watchlist.ts  tmdb.ts  anilist.ts
proxy.ts                      Auth0 routes: /auth/login, /auth/logout, /auth/callback
public/sw.js                  Service worker (offline + install)
```

### Social features — how they work

- **Profiles** are created automatically on first sign-in (handle from the Auth0 nickname/email; editable on the profile page).
- **Logs** are diary entries: date watched, optional half-star rating, mood tags, review, spoiler flag, rewatch flag and
  visibility — *Everyone*, *Followers* or *Only me*. Logging a movie also marks it Completed on your list.
- **Feed**: *Following* shows people you follow (and you); *Everyone* shows public posts.
- **Likes / comments / replies** on posts (replies are one level deep). Authors can delete their posts; comment authors
  and post owners can delete comments.
- **Notifications** for likes, comments, replies and follows; undoing a like/follow removes its notification.
- Privacy is enforced on the server for every read and write (feed, title reviews, profiles, comments, likes).

MongoDB collections (created with indexes automatically): `watchlist`, `profiles`, `follows`, `logs`, `likes`,
`comments`, `notifications`.


---

## 1. Get your keys

### Auth0
1. Go to https://manage.auth0.com and open **Applications → Create Application → Regular Web Application**.
2. On the **Settings** tab, copy **Domain**, **Client ID** and **Client Secret**.
3. Fill in these fields (add your production domain later):
   - **Allowed Callback URLs:** `http://localhost:3000/auth/callback`
   - **Allowed Logout URLs:** `http://localhost:3000`
   - **Allowed Web Origins:** `http://localhost:3000`
4. Optional: turn on Google or other social logins under **Authentication → Social**.

### MongoDB
1. Create a free cluster on MongoDB Atlas (https://cloud.mongodb.com).
2. Under **Database Access**, add a user with read/write access.
3. Under **Network Access**, allow your IP. For Vercel, allow `0.0.0.0/0`.
4. Go to **Connect → Drivers** and copy the `mongodb+srv://…` connection string.

The app creates the `watchlist` collection and its indexes on first use.

### TMDB
1. Create an account at https://www.themoviedb.org.
2. Go to **Settings → API** and request a **Developer** key.
3. Copy the **API Read Access Token** (the long one).

AniList doesn't need a key.

## 2. Run locally

```bash
cp .env.example .env.local      # then fill it in
openssl rand -hex 32            # paste the output as AUTH0_SECRET
npm install
npm run dev                     # http://localhost:3000
```

## 3. Deploy (Vercel recommended)

1. Push the project to GitHub and import it in Vercel.
2. Add every variable from `.env.local` in Vercel's settings. Set `APP_BASE_URL=https://your-domain.com`.
3. In Auth0, add the production URLs alongside the localhost ones:
   - Callback: `https://your-domain.com/auth/callback`
   - Logout and Web Origin: `https://your-domain.com`

Any Node host works too (Render, Railway, a VPS): run `npm run build && npm start`.

## 4. Install on Android

**Option A: install the PWA (no build needed).** Open your deployed site in Chrome on Android and tap **Install app**, either from the menu or from the button on the **Me** tab. It gets a home-screen icon, opens full-screen and keeps recently opened pages available offline.

**Option B: a real APK / Play Store app (Trusted Web Activity).** The Android app is a thin shell that opens your website full-screen in Chrome. Auth0 login works normally because it runs inside Chrome, not a WebView. It needs a deployed HTTPS URL.

```bash
npm i -g @bubblewrap/cli
mkdir android && cd android
bubblewrap init --manifest https://your-domain.com/manifest.webmanifest
#   package id e.g. com.yourname.reeltrack — it will create a signing key
bubblewrap build                  # produces app-release-signed.apk and .aab
bubblewrap fingerprint list       # shows the SHA-256 fingerprint
```

Next, prove the app and website belong together so Android hides the URL bar:
1. Set `ANDROID_PACKAGE_NAME` and `ANDROID_SHA256_FINGERPRINTS` in your hosting environment, then redeploy.
2. Check that `https://your-domain.com/.well-known/assetlinks.json` shows them.
3. If you publish on Play, also add the **Play App Signing** SHA-256 from the Play Console, separated by a comma.
4. Install the APK with `adb install app-release-signed.apk`, or upload the `.aab` to the Play Console.

If you prefer a GUI, https://www.pwabuilder.com produces the same Android package from your URL.

Keep the `.keystore` file and its password safe. You need them for every future update.

---

## API (signed-in users)

| Method | Route | Body / query |
|---|---|---|
| GET | `/api/watchlist` | `?status=watching` (optional) |
| GET | `/api/watchlist/:kind/:id` | `kind` = `movie` \| `tv` \| `anime` |
| PUT | `/api/watchlist/:kind/:id` | `{ status, season, episode, totalEpisodes, rating, notes, title, poster, date }` (any subset) |
| DELETE | `/api/watchlist/:kind/:id` | — |

Statuses: `watching`, `plan`, `completed`, `on_hold`, `dropped`. Movie and TV ids come from TMDB; anime ids come from AniList.

## Notes

- **Region:** `DEFAULT_REGION=IN` controls theatrical release dates and the "Where to watch" providers. Streaming data comes from TMDB via JustWatch.
- **Caching:** API responses are cached on the server (lists for 3–6 h, details for 6 h, anime airing data for 30 min), so you stay well within TMDB's and AniList's rate limits.
- **Attribution:** TMDB's terms require attribution. It's in the footer and on the Me tab. You should also add the TMDB logo (https://www.themoviedb.org/about/logos-attribution).
- **Licensing:** TMDB is free for non-commercial use. If you plan to monetise the app, contact TMDB about a commercial license first.
- **Anime vs TV:** Japanese animation is removed from TMDB's TV rows so it isn't listed twice; the Anime tab (AniList) covers it.
