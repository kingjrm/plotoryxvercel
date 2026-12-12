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

/**
 * Applies exact year or decade/classic filters to TMDB discover parameters.
 */
export function applyYearFilter(apiParams, year, fieldPrefix) {
  if (!year) return;
  if (/^\d{4}$/.test(year)) {
    apiParams[`${fieldPrefix}_year`] = year;
  } else if (year === "2020s") {
    apiParams[`${fieldPrefix}_date.gte`] = "2020-01-01";
  } else if (year === "2010s") {
    apiParams[`${fieldPrefix}_date.gte`] = "2010-01-01";
    apiParams[`${fieldPrefix}_date.lte`] = "2019-12-31";
  } else if (year === "classic") {
    apiParams[`${fieldPrefix}_date.lte`] = "2009-12-31";
  }
}

/**
 * Fetches official TMDB title logo and top genres for a featured catalog item.
 */
export async function fetchFeaturedMeta(results, fallbackType = "movie") {
  const first = results?.find((m) => m.backdrop_path) || results?.[0];
  if (!first?.id) return null;

  const itemType =
    first.media_type === "tv" || (!first.title && first.name)
      ? "tv"
      : first.media_type === "movie"
        ? "movie"
        : fallbackType;

  const details = await fetchFromTMDB(`/${itemType}/${first.id}`, {
    append_to_response: "images",
    include_image_language: "en,null",
  }).catch(() => null);

  if (!details) return null;

  return {
    id: first.id,
    logoUrl: getTmdbLogoUrl(details.images, "w500"),
    genres: (details.genres || []).slice(0, 3).map((g) => g.name),
  };
}

const UNRELEASED_STATUSES = new Set([
  "Planned",
  "In Production",
  "Post Production",
  "Rumored",
]);

/**
 * Returns true when a movie or show has not been released yet.
 */
export function isComingSoon(item, referenceDate) {
  if (!item) return false;
  const today = referenceDate || new Date().toISOString().slice(0, 10);
  const releaseDate = item.release_date || item.first_air_date || "";

  if (releaseDate && /^\d{4}-\d{2}-\d{2}$/.test(releaseDate)) {
    if (releaseDate > today) return true;
  }

  if (item.status && UNRELEASED_STATUSES.has(item.status)) {
    return !releaseDate || releaseDate > today;
  }

  return false;
}

/**
 * Formats a YYYY-MM-DD TMDB date into a readable label (e.g. "Dec 18, 2026").
 */
export function formatReleaseDate(dateStr) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || "";
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/**
 * Formats a YYYY-MM-DD TMDB date into a compact badge label (e.g. "Dec 18").
 */
export function formatShortDate(dateStr) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return "";
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/**
 * Returns true if TMDB movie or TV details represent Japanese anime.
 */
export function isAnimeContent(details) {
  if (!details) return false;
  const isJa = details.original_language === "ja";
  const hasAnimation = Array.isArray(details.genres)
    ? details.genres.some((g) => g.id === 16)
    : Array.isArray(details.genre_ids)
      ? details.genre_ids.includes(16)
      : false;
  const isJpCountry =
    Array.isArray(details.origin_country) && details.origin_country.includes("JP");
  return isJa && (hasAnimation || isJpCountry);
}
