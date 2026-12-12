import { fetchFromTMDB, getTmdbLogoUrl, isComingSoon } from "@/config/tmdb";
import { FRANCHISE_LIST, HOME_GENRE_CARDS } from "@/config/homeCollections";
import HomePageClient from "@/components/HomePageClient";

// Opt into dynamic rendering (SSR) since it accesses external data
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const today = new Date().toISOString().slice(0, 10);

  // Core homepage lists fetched concurrently
  const [trending, popularMovies, topTv, nowPlaying, upcomingDiscover] =
    await Promise.all([
      fetchFromTMDB("/trending/all/day"),
      fetchFromTMDB("/movie/popular"),
      fetchFromTMDB("/tv/top_rated"),
      fetchFromTMDB("/movie/now_playing"),
      fetchFromTMDB("/discover/movie", {
        sort_by: "popularity.desc",
        "primary_release_date.gte": today,
        page: "1",
      }),
    ]);

  // Hero slides metadata + #1 spotlight cast/trailer
  const heroItems = trending?.results?.slice(0, 5) || [];

  // Filter New in Theaters (released movies with backdrops)
  const newInTheatersRaw = (nowPlaying?.results || [])
    .filter((m) => m?.backdrop_path && !isComingSoon(m, today))
    .slice(0, 10);

  // Filter Coming Soon (future releases with backdrops, deduped)
  const seenUpcoming = new Set();
  const comingSoonRaw = (upcomingDiscover?.results || [])
    .filter((m) => {
      if (!m?.id || !m?.backdrop_path || seenUpcoming.has(m.id)) return false;
      if (!isComingSoon(m, today)) return false;
      seenUpcoming.add(m.id);
      return true;
    })
    .slice(0, 10);

  // Deduplicated movie IDs needing logo images (theaters + coming soon)
  const showcaseMovieIds = Array.from(
    new Set([
      ...newInTheatersRaw.map((m) => m.id),
      ...comingSoonRaw.map((m) => m.id),
    ])
  );

  // Fetch hero details, showcase logos, genre backdrops, and franchises in parallel
  const [heroResponses, showcaseResponses, genreDiscoverResponses, collectionResponses] =
    await Promise.all([
      Promise.all(
        heroItems.map((item, idx) => {
          if (!item?.id) return Promise.resolve(null);
          const itemType =
            item.media_type === "tv" || (!item.title && item.name)
              ? "tv"
              : "movie";
          return fetchFromTMDB(`/${itemType}/${item.id}`, {
            append_to_response: idx === 0 ? "credits,videos,images" : "images",
            include_image_language: "en,null",
          }).catch(() => null);
        })
      ),
      Promise.all(
        showcaseMovieIds.map((movieId) =>
          fetchFromTMDB(`/movie/${movieId}/images`, {
            include_image_language: "en,null",
          }).catch(() => null)
        )
      ),
      Promise.all(
        HOME_GENRE_CARDS.map((g) =>
          fetchFromTMDB("/discover/movie", {
            with_genres: String(g.id),
            sort_by: "popularity.desc",
            "vote_count.gte": "200",
            page: "1",
          }).catch(() => null)
        )
      ),
      Promise.all(
        FRANCHISE_LIST.map((f) =>
          fetchFromTMDB(`/collection/${f.id}`).catch(() => null)
        )
      ),
    ]);

  const heroMetaById = {};
  heroItems.forEach((item, idx) => {
    const details = heroResponses[idx];
    if (!item?.id || !details) return;
    heroMetaById[item.id] = {
      logoUrl: getTmdbLogoUrl(details.images, "w500"),
      genres: (details.genres || []).slice(0, 2).map((g) => g.name),
    };
  });

  const showcaseLogoById = {};
  showcaseMovieIds.forEach((movieId, idx) => {
    const imgData = showcaseResponses[idx];
    if (imgData) {
      showcaseLogoById[movieId] = getTmdbLogoUrl(imgData, "w500");
    }
  });

  const newInTheaters = newInTheatersRaw.map((m) => ({
    ...m,
    logoUrl: showcaseLogoById[m.id] || "",
  }));

  const comingSoonMovies = comingSoonRaw.map((m) => ({
    ...m,
    logoUrl: showcaseLogoById[m.id] || "",
  }));

  // Pick a distinct backdrop for each genre card
  const usedGenreBackdrops = new Set();
  const genreCards = HOME_GENRE_CARDS.map((g, idx) => {
    const results = genreDiscoverResponses[idx]?.results || [];
    const pick =
      results.find(
        (m) => m.backdrop_path && !usedGenreBackdrops.has(m.backdrop_path)
      ) || results.find((m) => m.backdrop_path);
    if (pick?.backdrop_path) {
      usedGenreBackdrops.add(pick.backdrop_path);
    }
    return {
      ...g,
      backdropPath: pick?.backdrop_path || "",
    };
  });

  const franchiseCards = FRANCHISE_LIST.map((f, idx) => {
    const col = collectionResponses[idx];
    const fallbackBg =
      col?.parts?.find((p) => p.backdrop_path)?.backdrop_path || "";
    const backdropPath = col?.backdrop_path || fallbackBg;
    if (!col || !backdropPath) return null;
    return {
      id: f.id,
      title: f.title,
      collectionName: col.name || f.title,
      backdropPath,
      partCount: Array.isArray(col.parts) ? col.parts.length : 0,
    };
  }).filter(Boolean);

  const topOneDetails = heroResponses[0] || null;

  return (
    <HomePageClient
      trending={trending}
      popularMovies={popularMovies}
      topTv={topTv}
      topOneDetails={topOneDetails}
      heroMetaById={heroMetaById}
      newInTheaters={newInTheaters}
      comingSoonMovies={comingSoonMovies}
      genreCards={genreCards}
      franchiseCards={franchiseCards}
    />
  );
}
