import { fetchFromTMDB, getTmdbLogoUrl } from "@/config/tmdb";
import HomePageClient from "@/components/HomePageClient";

// Opt into dynamic rendering (SSR) since it accesses external data
export const dynamic = "force-dynamic";

export default async function HomePage() {
  // Fetch data concurrently on the server
  const [trending, popularMovies, topTv] = await Promise.all([
    fetchFromTMDB("/trending/all/day"),
    fetchFromTMDB("/movie/popular"),
    fetchFromTMDB("/tv/top_rated"),
  ]);

  // Fetch title logos, genres, and (#1) cast/trailer concurrently for the 5 hero slides
  const heroItems = trending?.results?.slice(0, 5) || [];
  const heroResponses = await Promise.all(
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
  );

  const heroMetaById = {};
  heroItems.forEach((item, idx) => {
    const details = heroResponses[idx];
    if (!item?.id || !details) return;
    heroMetaById[item.id] = {
      logoUrl: getTmdbLogoUrl(details.images, "w500"),
      genres: (details.genres || []).slice(0, 2).map((g) => g.name),
    };
  });

  const topOneDetails = heroResponses[0] || null;

  return (
    <HomePageClient
      trending={trending}
      popularMovies={popularMovies}
      topTv={topTv}
      topOneDetails={topOneDetails}
      heroMetaById={heroMetaById}
    />
  );
}
