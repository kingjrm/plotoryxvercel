import { applyYearFilter, fetchFromTMDB } from "@/config/tmdb";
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

  if (type === "trending") {
    const media = ["all", "movie", "tv"].includes(searchParams.get("media"))
      ? searchParams.get("media")
      : "all";
    const window = searchParams.get("window") === "week" ? "week" : "day";
    const data = await fetchFromTMDB(`/trending/${media}/${window}`, { page });
    return NextResponse.json(data || { results: [], total_pages: 0 });
  }

  if (type === "anime") {
    const media = searchParams.get("media") === "movie" ? "movie" : "tv";
    const sortBy = list === "top_rated" ? "vote_average.desc" : "popularity.desc";
    const apiParams = {
      page,
      sort_by: sortBy,
      with_original_language: "ja",
      with_genres: genre ? `16,${genre}` : "16",
    };
    if (list === "top_rated") apiParams["vote_count.gte"] = "150";
    if (minRating) apiParams["vote_average.gte"] = minRating;
    applyYearFilter(apiParams, year, media === "movie" ? "primary_release" : "first_air");

    const data = await fetchFromTMDB(`/discover/${media}`, apiParams);
    const tagged = (data?.results || []).map((item) => ({
      ...item,
      media_type: media,
    }));
    return NextResponse.json({
      ...(data || {}),
      results: tagged,
      total_pages: data?.total_pages || 0,
    });
  }

  const sortBy = list === "top_rated" ? "vote_average.desc" : "popularity.desc";
  const apiParams = { page, sort_by: sortBy };
  if (list === "top_rated") apiParams["vote_count.gte"] = type === "tv" ? "200" : "300";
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
      applyYearFilter(apiParams, year, "first_air");
      const data = await fetchFromTMDB("/discover/tv", apiParams);
      return NextResponse.json(data || { results: [], total_pages: 0 });
    }

    if (genre) apiParams["with_genres"] = genre;
    applyYearFilter(apiParams, year, "first_air");

    const hasDiscoverFilters = Boolean(genre || language || minRating || year);
    let endpoint = "/discover/tv";
    if (!hasDiscoverFilters) {
      if (list === "top_rated") endpoint = "/tv/top_rated";
      else if (list === "on_the_air") endpoint = "/tv/on_the_air";
      else if (list === "airing_today") endpoint = "/tv/airing_today";
      else endpoint = "/tv/popular";
    }

    const data = await fetchFromTMDB(endpoint, apiParams);
    return NextResponse.json(data || { results: [], total_pages: 0 });
  }

  if (genre) apiParams["with_genres"] = genre;
  applyYearFilter(apiParams, year, "primary_release");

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
