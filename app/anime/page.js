import { applyYearFilter, fetchFeaturedMeta, fetchFromTMDB } from "@/config/tmdb";
import CatalogClient from "@/components/CatalogClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Anime | Plotoryx",
  description: "Stream popular and top-rated Japanese anime series and movies in Sub or Dub on Plotoryx.",
};

export default async function AnimePage({ searchParams }) {
  const resolved = await searchParams;
  const media = resolved.media === "movie" ? "movie" : "tv";
  const genre = resolved.genre || "";
  const list = resolved.list === "top_rated" ? "top_rated" : "popular";
  const minRating = resolved.rating || "";
  const year = resolved.year || "";

  const apiParams = {
    page: "1",
    sort_by: list === "top_rated" ? "vote_average.desc" : "popularity.desc",
    with_original_language: "ja",
    with_genres: genre ? `16,${genre}` : "16",
  };
  if (list === "top_rated") apiParams["vote_count.gte"] = "150";
  if (minRating) apiParams["vote_average.gte"] = minRating;
  applyYearFilter(
    apiParams,
    year,
    media === "movie" ? "primary_release" : "first_air"
  );

  const anime = await fetchFromTMDB(`/discover/${media}`, apiParams);
  const taggedResults = (anime?.results || []).map((item) => ({
    ...item,
    media_type: media,
  }));
  const featuredMeta = await fetchFeaturedMeta(taggedResults, media);

  return (
    <CatalogClient
      mode="anime"
      initialItems={taggedResults}
      initialGenre={genre}
      initialList={list}
      initialRating={minRating}
      initialYear={year}
      initialMedia={media}
      featuredMeta={featuredMeta}
      totalPages={anime?.total_pages || 1}
    />
  );
}
