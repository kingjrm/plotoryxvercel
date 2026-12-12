import { fetchFromTMDB } from "@/config/tmdb";
import { NextResponse } from "next/server";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") || "movie";
  const page = searchParams.get("page") || "1";
  const genre = searchParams.get("genre");
  const category = searchParams.get("category");
  const minRating = searchParams.get("min_rating");
  const language = searchParams.get("language");
  const list = searchParams.get("list") || "popular";
  const year = searchParams.get("year");

  const sortBy =
    list === "top_rated" ? "vote_average.desc" : "popularity.desc";

  const apiParams = { page, sort_by: sortBy };
  if (list === "top_rated") apiParams["vote_count.gte"] = "300";
  if (minRating) apiParams["vote_average.gte"] = minRating;
  if (language) apiParams["with_original_language"] = language;

  if (type === "tv") {
    if (category) {
      switch (category) {
        case "kdrama": apiParams["with_original_language"] = "ko"; apiParams["with_genres"] = "18"; break;
        case "cdrama": apiParams["with_original_language"] = "zh"; apiParams["with_genres"] = "18"; break;
        case "jdrama": apiParams["with_original_language"] = "ja"; apiParams["with_genres"] = "18"; break;
        case "anime":  apiParams["with_original_language"] = "ja"; apiParams["with_genres"] = "16"; break;
      }
      if (genre) apiParams["with_genres"] = (apiParams["with_genres"] || "") + "," + genre;
      const data = await fetchFromTMDB("/discover/tv", apiParams);
      return NextResponse.json(data || { results: [], total_pages: 0 });
    } else {
      if (genre) apiParams["with_genres"] = genre;
      const endpoint = genre || language || minRating ? "/discover/tv" : "/tv/popular";
      const data = await fetchFromTMDB(endpoint, apiParams);
      return NextResponse.json(data || { results: [], total_pages: 0 });
    }
  } else {
    if (genre) apiParams["with_genres"] = genre;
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

    const hasDiscoverFilters = Boolean(genre || language || minRating || year);
    let endpoint = "/discover/movie";
    if (!hasDiscoverFilters) {
      if (list === "top_rated") endpoint = "/movie/top_rated";
      else if (list === "now_playing") endpoint = "/movie/now_playing";
      else if (list === "upcoming") endpoint = "/movie/upcoming";
      else endpoint = "/movie/popular";
    }

    const data = await fetchFromTMDB(endpoint, apiParams);
    return NextResponse.json(data || { results: [], total_pages: 0 });
  }
}
