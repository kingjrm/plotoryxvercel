import { NextResponse } from "next/server";
import { fetchFromTMDB, getTmdbLogoUrl } from "@/config/tmdb";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  const type = searchParams.get("type") === "tv" ? "tv" : "movie";

  if (!id || !/^\d+$/.test(id)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  const data = await fetchFromTMDB(`/${type}/${id}`, {
    append_to_response: "images,videos",
    include_image_language: "en,null",
  });

  if (!data) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const videos = data.videos?.results || [];
  const ytVideos = videos.filter((v) => v.site === "YouTube" && v.key);
  const bestVideo =
    ytVideos.find((v) => v.type === "Trailer" && v.official) ||
    ytVideos.find((v) => v.type === "Trailer") ||
    ytVideos.find((v) => v.type === "Teaser") ||
    ytVideos[0] ||
    null;

  const releaseDate = data.release_date || data.first_air_date || "";
  const rating =
    data.vote_average && data.vote_average > 0
      ? (Math.round(data.vote_average * 10) / 10).toFixed(1)
      : null;

  return NextResponse.json(
    {
      id: Number(id),
      type,
      title: data.title || data.name || "",
      logoUrl: getTmdbLogoUrl(data.images, "w500"),
      trailerKey: bestVideo?.key || "",
      backdrop: data.backdrop_path
        ? `https://image.tmdb.org/t/p/w780${data.backdrop_path}`
        : "",
      overview: data.overview || "",
      rating,
      year: releaseDate ? releaseDate.slice(0, 4) : "",
      runtime: data.runtime || data.episode_run_time?.[0] || 0,
      seasons: data.number_of_seasons || 0,
      genres: (data.genres || []).slice(0, 3).map((g) => g.name),
    },
    {
      headers: {
        "Cache-Control": "public, max-age=3600, s-maxage=3600",
      },
    }
  );
}
