import { fetchFromTMDB, getTmdbLogoUrl } from "@/config/tmdb";
import MoviesClient from "@/components/MoviesClient";

export const dynamic = "force-dynamic";

export default async function MoviesPage({ searchParams }) {
  const resolvedSearchParams = await searchParams;
  const genre = resolvedSearchParams.genre || null;
  const list = resolvedSearchParams.list || "popular";
  const minRating = resolvedSearchParams.rating || "";
  const year = resolvedSearchParams.year || "";

  const apiParams = {
    page: "1",
    sort_by: list === "top_rated" ? "vote_average.desc" : "popularity.desc",
  };
  if (list === "top_rated") apiParams["vote_count.gte"] = "300";
  if (genre) apiParams["with_genres"] = genre;
  if (minRating) apiParams["vote_average.gte"] = minRating;
  if (year) {
    if (/^\d{4}$/.test(year)) {
      apiParams["primary_release_year"] = year;
    } else if (year === "2020s") {
      apiParams["primary_release_date.gte"] = "2020-01-01";
    } else if (year === "2010s") {
      apiParams["primary_release_date.gte"] = "2010-01-01";
      apiParams["primary_release_date.lte"] = "2019-12-31";
    } else if (year === "classic") {
      apiParams["primary_release_date.lte"] = "2009-12-31";
    }
  }

  const hasFilters = Boolean(genre || minRating || year);
  let endpoint = "/discover/movie";
  if (!hasFilters) {
    if (list === "top_rated") endpoint = "/movie/top_rated";
    else if (list === "now_playing") endpoint = "/movie/now_playing";
    else if (list === "upcoming") endpoint = "/movie/upcoming";
    else endpoint = "/movie/popular";
  }

  const movies = await fetchFromTMDB(endpoint, apiParams);
  const totalPages = movies?.total_pages || 1;

  // Fetch official title logo + genres for the featured #1 movie
  let featuredMeta = null;
  const firstMovie = movies?.results?.find((m) => m.backdrop_path) || movies?.results?.[0];
  if (firstMovie?.id) {
    const details = await fetchFromTMDB(`/movie/${firstMovie.id}`, {
      append_to_response: "images",
      include_image_language: "en,null",
    }).catch(() => null);
    if (details) {
      featuredMeta = {
        id: firstMovie.id,
        logoUrl: getTmdbLogoUrl(details.images, "w500"),
        genres: (details.genres || []).slice(0, 3).map((g) => g.name),
      };
    }
  }

  return (
    <MoviesClient
      initialMovies={movies}
      initialGenre={genre}
      initialList={list}
      initialRating={minRating}
      initialYear={year}
      featuredMeta={featuredMeta}
      totalPages={totalPages}
    />
  );
}
