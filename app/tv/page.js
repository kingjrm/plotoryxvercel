import { applyYearFilter, fetchFeaturedMeta, fetchFromTMDB } from "@/config/tmdb";
import CatalogClient from "@/components/CatalogClient";

export const dynamic = "force-dynamic";

export default async function TvPage({ searchParams }) {
  const resolved = await searchParams;
  const category = resolved.category || "";
  const genre = resolved.genre || "";
  const list = resolved.list || "popular";
  const minRating = resolved.rating || "";
  const year = resolved.year || "";

  const apiParams = {
    page: "1",
    sort_by: list === "top_rated" ? "vote_average.desc" : "popularity.desc",
  };
  if (list === "top_rated") apiParams["vote_count.gte"] = "200";
  if (minRating) apiParams["vote_average.gte"] = minRating;

  if (category) {
    switch (category) {
      case "kdrama": apiParams["with_original_language"] = "ko"; apiParams["with_genres"] = "18"; break;
      case "cdrama": apiParams["with_original_language"] = "zh"; apiParams["with_genres"] = "18"; break;
      case "jdrama": apiParams["with_original_language"] = "ja"; apiParams["with_genres"] = "18"; break;
      case "anime":  apiParams["with_original_language"] = "ja"; apiParams["with_genres"] = "16"; break;
    }
    if (genre) apiParams["with_genres"] = (apiParams["with_genres"] || "") + `,${genre}`;
  } else if (genre) {
    apiParams["with_genres"] = genre;
  }
  applyYearFilter(apiParams, year, "first_air");

  const hasFilters = Boolean(category || genre || minRating || year);
  let endpoint = "/discover/tv";
  if (!hasFilters) {
    if (list === "top_rated") endpoint = "/tv/top_rated";
    else if (list === "on_the_air") endpoint = "/tv/on_the_air";
    else if (list === "airing_today") endpoint = "/tv/airing_today";
    else endpoint = "/tv/popular";
  }

  const tv = await fetchFromTMDB(endpoint, apiParams);
  const featuredMeta = await fetchFeaturedMeta(tv?.results, "tv");

  return (
    <CatalogClient
      mode="tv"
      initialItems={tv?.results || []}
      initialCategory={category}
      initialGenre={genre}
      initialList={list}
      initialRating={minRating}
      initialYear={year}
      featuredMeta={featuredMeta}
      totalPages={tv?.total_pages || 1}
    />
  );
}
