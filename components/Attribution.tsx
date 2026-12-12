export function Attribution() {
  return (
    <p>
      Movie and TV data from{" "}
      <a className="underline" href="https://www.themoviedb.org" target="_blank" rel="noreferrer">
        TMDB
      </a>
      . This product uses the TMDB API but is not endorsed or certified by TMDB. Anime data from{" "}
      <a className="underline" href="https://anilist.co" target="_blank" rel="noreferrer">
        AniList
      </a>
      {process.env.MAL_CLIENT_ID ? (
        <>
          . Anime scores from{" "}
          <a className="underline" href="https://myanimelist.net" target="_blank" rel="noreferrer">
            MyAnimeList
          </a>
        </>
      ) : null}
      .
    </p>
  );
}
