import { fetchFeaturedMeta, fetchFromTMDB } from "@/config/tmdb";
import CatalogClient from "@/components/CatalogClient";

export const dynamic = "force-dynamic";

export default async function TrendingPage({ searchParams }) {
  const resolved = await searchParams;
  const media = ["all", "movie", "tv"].includes(resolved.media)
    ? resolved.media
    : "all";
  const window = resolved.window === "week" ? "week" : "day";

  const trending = await fetchFromTMDB(`/trending/${media}/${window}`, { page: "1" });
  const featuredMeta = await fetchFeaturedMeta(trending?.results, "movie");

  return (
    <CatalogClient
      mode="trending"
      initialItems={trending?.results || []}
      initialMedia={media}
      initialWindow={window}
      featuredMeta={featuredMeta}
      totalPages={trending?.total_pages || 1}
    />
  );
}
