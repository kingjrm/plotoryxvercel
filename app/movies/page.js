import { applyYearFilter, fetchFeaturedMeta, fetchFromTMDB } from "@/config/tmdb";
import CatalogClient from "@/components/CatalogClient";

export const dynamic = "force-dynamic";

export default async function MoviesPage({ searchParams }) {
  const resolved = await searchParams;
  const genre = resolved.genre || null;
  const list = resolved.list || "popular";
  const minRating = resolved.rating || "";
  const year = resolved.year || "";

  const apiParams = {
    page: "1",
    sort_by: list === "top_rated" ? "vote_average.desc" : "popularity.desc",
  };
  if (list === "top_rated") apiParams["vote_count.gte"] = "300";
  if (genre) apiParams["with_genres"] = genre;
  if (minRating) apiParams["vote_average.gte"] = minRating;
  applyYearFilter(apiParams, year, "primary_release");

  const hasFilters = Boolean(genre || minRating || year);
  let endpoint = "/discover/movie";
  if (!hasFilters) {
    if (list === "top_rated") endpoint = "/movie/top_rated";
    else if (list === "now_playing") endpoint = "/movie/now_playing";
    else if (list === "upcoming") endpoint = "/movie/upcoming";
    else endpoint = "/movie/popular";
  }

  const movies = await fetchFromTMDB(endpoint, apiParams);
  const featuredMeta = await fetchFeaturedMeta(movies?.results, "movie");

  return (
    <CatalogClient
      mode="movie"
      initialItems={movies?.results || []}
      initialGenre={genre || ""}
      initialList={list}
      initialRating={minRating}
      initialYear={year}
      featuredMeta={featuredMeta}
      totalPages={movies?.total_pages || 1}
    />
  );
}
