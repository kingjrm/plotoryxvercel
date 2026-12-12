const TMDB_API_KEY = process.env.TMDB_API_KEY || "7b32ad01207d183920ef3b1db854fd1f";
const TMDB_BASE_URL = "https://api.themoviedb.org/3";

export async function fetchFromTMDB(endpoint, params = {}) {
  const queryParams = new URLSearchParams({
    api_key: TMDB_API_KEY,
    ...params,
  });

  const url = `${TMDB_BASE_URL}${endpoint}?${queryParams.toString()}`;

  try {
    const response = await fetch(url);
    if (!response.ok) {
      console.error(`TMDB API error: ${response.status} on endpoint ${endpoint}`);
      return null;
    }
    return await response.json();
  } catch (error) {
    console.error(`TMDB fetch failed on endpoint ${endpoint}:`, error);
    return null;
  }
}

/**
 * Picks the best available title logo URL from TMDB `images.logos`.
 */
export function getTmdbLogoUrl(images, size = "w500") {
  const logos = images?.logos;
  if (!Array.isArray(logos) || logos.length === 0) return "";

  const preferred =
    logos.find((l) => l.iso_639_1 === "en" && !l.file_path?.endsWith(".svg")) ||
    logos.find((l) => l.iso_639_1 === "en") ||
    logos.find((l) => l.iso_639_1 === null) ||
    logos[0];

  return preferred?.file_path
    ? `https://image.tmdb.org/t/p/${size}${preferred.file_path}`
    : "";
}
