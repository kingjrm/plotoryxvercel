import { fetchFromTMDB } from "@/config/tmdb";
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

  // Fetch extra metadata (cast, logo, trailer) for the #1 trending item of the day
  let topOneDetails = null;
  const topOne = trending?.results?.[0];
  if (topOne?.id) {
    const topType =
      topOne.media_type === "tv" || (!topOne.title && topOne.name)
        ? "tv"
        : "movie";
    topOneDetails = await fetchFromTMDB(`/${topType}/${topOne.id}`, {
      append_to_response: "credits,videos,images",
      include_image_language: "en,null",
    }).catch(() => null);
  }

  return (
    <HomePageClient
      trending={trending}
      popularMovies={popularMovies}
      topTv={topTv}
      topOneDetails={topOneDetails}
    />
  );
}
