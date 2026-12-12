"use client";

import { Fragment, useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import MovieCard from "@/components/MovieCard";

const MOVIE_GENRES = [
  { id: "",      name: "All Genres",  icon: "apps-outline" },
  { id: "28",    name: "Action",      icon: "flame-outline" },
  { id: "12",    name: "Adventure",   icon: "compass-outline" },
  { id: "16",    name: "Animation",   icon: "color-palette-outline" },
  { id: "35",    name: "Comedy",      icon: "happy-outline" },
  { id: "80",    name: "Crime",       icon: "shield-half-outline" },
  { id: "99",    name: "Documentary", icon: "videocam-outline" },
  { id: "18",    name: "Drama",       icon: "film-outline" },
  { id: "10751", name: "Family",      icon: "people-outline" },
  { id: "14",    name: "Fantasy",     icon: "sparkles-outline" },
  { id: "36",    name: "History",     icon: "library-outline" },
  { id: "27",    name: "Horror",      icon: "skull-outline" },
  { id: "10402", name: "Music",       icon: "musical-notes-outline" },
  { id: "9648",  name: "Mystery",     icon: "eye-outline" },
  { id: "10749", name: "Romance",     icon: "heart-outline" },
  { id: "878",   name: "Sci-Fi",      icon: "planet-outline" },
  { id: "53",    name: "Thriller",    icon: "flash-outline" },
  { id: "10752", name: "War",         icon: "ribbon-outline" },
  { id: "37",    name: "Western",     icon: "trail-sign-outline" },
];

const LIST_TABS = [
  { id: "popular",     label: "Popular",     icon: "flame-outline" },
  { id: "top_rated",   label: "Top Rated",   icon: "star-outline" },
  { id: "now_playing", label: "Now Playing", icon: "play-circle-outline" },
  { id: "upcoming",    label: "Upcoming",    icon: "calendar-outline" },
];

const RATING_OPTIONS = [
  { value: "",  label: "All Ratings" },
  { value: "7", label: "7+ Rated" },
  { value: "8", label: "8+ Rated" },
];

const YEAR_OPTIONS = [
  { value: "",        label: "All Years" },
  { value: "2026",    label: "2026" },
  { value: "2025",    label: "2025" },
  { value: "2024",    label: "2024" },
  { value: "2020s",   label: "2020s" },
  { value: "2010s",   label: "2010s" },
  { value: "classic", label: "Classic" },
];

export default function MoviesClient({
  initialMovies,
  initialGenre,
  initialList = "popular",
  initialRating = "",
  initialYear = "",
  featuredMeta,
  totalPages,
}) {
  const router = useRouter();

  const [movies, setMovies] = useState(initialMovies?.results || []);
  const [selectedGenre, setSelectedGenre] = useState(initialGenre || "");
  const [selectedList, setSelectedList] = useState(initialList || "popular");
  const [selectedRating, setSelectedRating] = useState(initialRating || "");
  const [selectedYear, setSelectedYear] = useState(initialYear || "");

  const [currentPage, setCurrentPage] = useState(1);
  const [maxPages, setMaxPages] = useState(totalPages || 1);
  const [filterLoading, setFilterLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const sentinelRef = useRef(null);
  const hasMountedRef = useRef(false);

  // Sync if server props change (e.g., clicking a genre from navbar/home)
  useEffect(() => {
    setMovies(initialMovies?.results || []);
    setSelectedGenre(initialGenre || "");
    setSelectedList(initialList || "popular");
    setSelectedRating(initialRating || "");
    setSelectedYear(initialYear || "");
    setCurrentPage(1);
    setMaxPages(totalPages || 1);
  }, [initialMovies, initialGenre, initialList, initialRating, initialYear, totalPages]);

  const buildQueryString = useCallback((genre, list, rating, year, page = 1) => {
    const params = new URLSearchParams();
    params.set("type", "movie");
    params.set("page", String(page));
    if (list && list !== "popular") params.set("list", list);
    if (genre) params.set("genre", genre);
    if (rating) params.set("min_rating", rating);
    if (year) params.set("year", year);
    return params.toString();
  }, []);

  const syncUrlAndFetch = useCallback(
    async ({ genre, list, rating, year }) => {
      setFilterLoading(true);
      const urlParams = new URLSearchParams();
      if (list && list !== "popular") urlParams.set("list", list);
      if (genre) urlParams.set("genre", genre);
      if (rating) urlParams.set("rating", rating);
      if (year) urlParams.set("year", year);
      const qs = urlParams.toString();
      router.replace(qs ? `/movies?${qs}` : "/movies", { scroll: false });

      try {
        const apiQs = buildQueryString(genre, list, rating, year, 1);
        const res = await fetch(`/api/discover?${apiQs}`);
        const data = await res.json();
        setMovies(data.results || []);
        setCurrentPage(1);
        setMaxPages(data.total_pages || 1);
      } catch (err) {
        console.error("Failed to filter movies:", err);
      } finally {
        setFilterLoading(false);
      }
    },
    [buildQueryString, router]
  );

  const updateFilter = (patch) => {
    const next = {
      genre: patch.genre !== undefined ? patch.genre : selectedGenre,
      list: patch.list !== undefined ? patch.list : selectedList,
      rating: patch.rating !== undefined ? patch.rating : selectedRating,
      year: patch.year !== undefined ? patch.year : selectedYear,
    };
    setSelectedGenre(next.genre);
    setSelectedList(next.list);
    setSelectedRating(next.rating);
    setSelectedYear(next.year);
    syncUrlAndFetch(next);
  };

  const resetFilters = () => {
    updateFilter({ genre: "", list: "popular", rating: "", year: "" });
  };

  const loadNextPage = useCallback(async () => {
    if (loadingMore || filterLoading || currentPage >= maxPages) return;
    setLoadingMore(true);
    const nextPage = currentPage + 1;
    try {
      const apiQs = buildQueryString(
        selectedGenre,
        selectedList,
        selectedRating,
        selectedYear,
        nextPage
      );
      const res = await fetch(`/api/discover?${apiQs}`);
      const data = await res.json();
      if (data.results && data.results.length > 0) {
        setMovies((prev) => [...prev, ...data.results]);
        setCurrentPage(nextPage);
        setMaxPages(data.total_pages || maxPages);
      } else {
        setMaxPages(currentPage);
      }
    } catch (err) {
      console.error("Error loading next page:", err);
    } finally {
      setLoadingMore(false);
    }
  }, [
    loadingMore,
    filterLoading,
    currentPage,
    maxPages,
    buildQueryString,
    selectedGenre,
    selectedList,
    selectedRating,
    selectedYear,
  ]);

  // Infinite scroll via IntersectionObserver
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
    }
    const el = sentinelRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          loadNextPage();
        }
      },
      { rootMargin: "350px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [loadNextPage]);

  const activeGenreObj = MOVIE_GENRES.find((g) => g.id === selectedGenre);
  const activeListObj = LIST_TABS.find((t) => t.id === selectedList) || LIST_TABS[0];
  const hasAnyFilter = Boolean(
    selectedGenre || selectedRating || selectedYear || selectedList !== "popular"
  );

  const pageHeading = selectedGenre && activeGenreObj
    ? `${activeGenreObj.name} Movies`
    : `${activeListObj.label} Movies`;

  const featuredMovie =
    movies.find((m) => m.backdrop_path) || movies[0] || null;
  const featuredLogo =
    featuredMovie && featuredMeta?.id === featuredMovie.id
      ? featuredMeta.logoUrl
      : "";
  const featuredGenres =
    featuredMovie && featuredMeta?.id === featuredMovie.id
      ? featuredMeta.genres
      : [];
  const featuredBg = featuredMovie?.backdrop_path
    ? `https://image.tmdb.org/t/p/original${featuredMovie.backdrop_path}`
    : "";
  const featuredTitle = featuredMovie?.title || "Popular Movies";
  const featuredRating =
    featuredMovie?.vote_average && featuredMovie.vote_average > 0
      ? (Math.round(featuredMovie.vote_average * 10) / 10).toFixed(1)
      : null;
  const featuredYear = featuredMovie?.release_date?.slice(0, 4) || "";

  return (
    <div className="movies-page">
      {/* Compact Cinematic Spotlight Banner */}
      {featuredMovie && (
        <section
          className="movies-spotlight"
          style={
            featuredBg
              ? { backgroundImage: `url('${featuredBg}')` }
              : undefined
          }
        >
          <div className="movies-spotlight-scrim" />
          <div className="container movies-spotlight-inner">
            <div className="movies-spotlight-badge">
              <span className="movies-badge-dot" />
              <span>
                {selectedGenre && activeGenreObj
                  ? `Featured in ${activeGenreObj.name}`
                  : `Featured · ${activeListObj.label}`}
              </span>
            </div>

            {featuredLogo ? (
              <img
                src={featuredLogo}
                alt={featuredTitle}
                className="movies-spotlight-logo"
              />
            ) : (
              <h1 className="movies-spotlight-title">{featuredTitle}</h1>
            )}

            <div className="movies-spotlight-meta">
              {featuredRating && (
                <span className="msm-rating">
                  <ion-icon name="star"></ion-icon> {featuredRating}
                </span>
              )}
              {featuredYear && (
                <>
                  {featuredRating && <span className="msm-dot" aria-hidden="true">&middot;</span>}
                  <span>{featuredYear}</span>
                </>
              )}
              {(featuredRating || featuredYear) && (
                <span className="msm-dot" aria-hidden="true">&middot;</span>
              )}
              <span>Movie</span>
              {featuredGenres.map((g) => (
                <Fragment key={g}>
                  <span className="msm-dot" aria-hidden="true">&middot;</span>
                  <span>{g}</span>
                </Fragment>
              ))}
            </div>

            {featuredMovie.overview && (
              <p className="movies-spotlight-overview">{featuredMovie.overview}</p>
            )}

            <div className="movies-spotlight-actions">
              <Link
                href={`/watch?id=${featuredMovie.id}&type=movie`}
                className="btn netflix-btn-play"
              >
                <ion-icon name="play" style={{ fontSize: "1.1rem" }}></ion-icon>
                Play
              </Link>
              <Link
                href={`/details?id=${featuredMovie.id}&type=movie`}
                className="btn netflix-btn-info"
              >
                <ion-icon
                  name="information-circle-outline"
                  style={{ fontSize: "1.15rem" }}
                ></ion-icon>
                More info
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Main Catalog Controls & Grid */}
      <div className="container movies-catalog">
        {/* Top Glass Controls Bar */}
        <div className="movies-controls-bar">
          <div className="movies-pill-tabs" role="tablist" aria-label="Movie lists">
            {LIST_TABS.map(({ id, label, icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={selectedList === id}
                className={`movies-pill-tab ${selectedList === id ? "active" : ""}`}
                onClick={() => updateFilter({ list: id })}
              >
                <ion-icon name={icon}></ion-icon>
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="movies-right-filters">
            <div className="movies-pill-tabs compact" aria-label="Minimum rating">
              {RATING_OPTIONS.map(({ value, label }) => (
                <button
                  key={value || "any"}
                  type="button"
                  className={`movies-pill-tab ${selectedRating === value ? "active" : ""}`}
                  onClick={() => updateFilter({ rating: value })}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="movies-year-pill">
              <ion-icon name="calendar-clear-outline"></ion-icon>
              <select
                aria-label="Filter by release year"
                value={selectedYear}
                onChange={(e) => updateFilter({ year: e.target.value })}
              >
                {YEAR_OPTIONS.map(({ value, label }) => (
                  <option key={value || "all"} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            {hasAnyFilter && (
              <button
                type="button"
                className="movies-reset-pill"
                onClick={resetFilters}
              >
                <ion-icon name="refresh-outline"></ion-icon>
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Genre Pills */}
        <div className="movies-genre-strip" role="region" aria-label="Movie genres">
          {MOVIE_GENRES.map(({ id, name, icon }) => (
            <button
              key={id || "all"}
              type="button"
              className={`movies-genre-pill ${selectedGenre === id ? "active" : ""}`}
              onClick={() => updateFilter({ genre: id })}
            >
              <ion-icon name={icon}></ion-icon>
              <span>{name}</span>
            </button>
          ))}
        </div>

        {/* Section Header */}
        <div className="movies-grid-header">
          <div className="section-heading" style={{ marginBottom: 0 }}>
            <h2 className="section-title">{pageHeading}</h2>
            <p className="section-subtitle">
              {selectedRating ? `${selectedRating}+ rated · ` : ""}
              {selectedYear ? `${YEAR_OPTIONS.find((y) => y.value === selectedYear)?.label} · ` : ""}
              {movies.length} titles loaded
            </p>
          </div>
        </div>

        {/* Movies Grid */}
        {filterLoading ? (
          <div className="movie-grid">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="movies-skeleton-card">
                <div className="movies-skeleton-thumb" />
                <div className="movies-skeleton-title" />
                <div className="movies-skeleton-meta" />
              </div>
            ))}
          </div>
        ) : movies.length > 0 ? (
          <div className="movie-grid" id="movieGrid">
            {movies.map((item, idx) => (
              <MovieCard key={`${item.id}-${idx}`} item={item} />
            ))}
          </div>
        ) : (
          <div className="movies-empty-state">
            <ion-icon name="film-outline"></ion-icon>
            <h3>No movies match those filters</h3>
            <p>Try clearing a filter or picking another genre.</p>
            <button type="button" className="movies-reset-pill" onClick={resetFilters}>
              <ion-icon name="refresh-outline"></ion-icon>
              <span>Show Popular Movies</span>
            </button>
          </div>
        )}

        {/* Infinite Scroll Sentinel */}
        <div ref={sentinelRef} style={{ height: "1px" }} />
        {loadingMore && (
          <div className="movies-load-more">
            <ion-icon name="sync-outline" className="spin"></ion-icon>
            <span>Loading more movies...</span>
          </div>
        )}
      </div>

      <style jsx>{`
        .movies-page {
          min-height: 100vh;
          padding-bottom: 60px;
        }

        /* Compact Cinematic Spotlight */
        .movies-spotlight {
          position: relative;
          min-height: 430px;
          padding-top: calc(var(--header-height) + 28px);
          padding-bottom: 40px;
          background-size: cover;
          background-position: center 22%;
          background-repeat: no-repeat;
          display: flex;
          align-items: flex-end;
        }
        .movies-spotlight-scrim {
          position: absolute;
          inset: 0;
          background:
            linear-gradient(
              to top,
              #0a0a0a 0%,
              rgba(10, 10, 10, 0.85) 35%,
              rgba(10, 10, 10, 0.35) 75%,
              rgba(10, 10, 10, 0.55) 100%
            ),
            linear-gradient(
              to right,
              rgba(10, 10, 10, 0.92) 0%,
              rgba(10, 10, 10, 0.5) 48%,
              transparent 100%
            );
          pointer-events: none;
        }
        .movies-spotlight-inner {
          position: relative;
          z-index: 2;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
        }
        .movies-spotlight-badge {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 4px 11px;
          border-radius: 99px;
          background: rgba(255, 255, 255, 0.09);
          border: 1px solid rgba(255, 255, 255, 0.12);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          color: rgba(255, 255, 255, 0.86);
          font-size: 0.7rem;
          font-weight: 700;
          letter-spacing: 0.05em;
          text-transform: uppercase;
          margin-bottom: 14px;
        }
        .movies-badge-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #e50914;
          box-shadow: 0 0 8px rgba(229, 9, 20, 0.9);
        }
        .movies-spotlight-logo {
          max-height: 76px;
          max-width: 310px;
          width: auto;
          object-fit: contain;
          object-position: left bottom;
          margin-bottom: 12px;
          filter: drop-shadow(0 4px 16px rgba(0, 0, 0, 0.7));
        }
        .movies-spotlight-title {
          margin: 0 0 10px;
          font-family: 'Bebas Neue', var(--font-family-title), sans-serif;
          font-size: clamp(2.1rem, 4.2vw, 3.2rem);
          line-height: 1;
          letter-spacing: 1px;
          color: #ffffff;
        }
        .movies-spotlight-meta {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 7px;
          margin-bottom: 10px;
          font-size: 0.82rem;
          color: rgba(255, 255, 255, 0.78);
        }
        .msm-dot {
          color: rgba(255, 255, 255, 0.45);
          font-weight: 700;
        }
        .msm-rating {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          font-weight: 700;
          color: #ffffff;
        }
        .msm-rating ion-icon {
          color: #e50914;
          font-size: 0.85rem;
        }
        .movies-spotlight-overview {
          margin: 0 0 18px;
          max-width: 520px;
          font-size: 0.86rem;
          line-height: 1.5;
          color: rgba(255, 255, 255, 0.76);
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
        .movies-spotlight-actions {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        /* Catalog & Glass Controls */
        .movies-catalog {
          padding-top: 8px;
        }
        .movies-controls-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px;
          margin-bottom: 14px;
        }
        .movies-pill-tabs {
          display: inline-flex;
          align-items: center;
          gap: 3px;
          padding: 5px;
          border-radius: 99px;
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.08);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          overflow-x: auto;
          max-width: 100%;
          scrollbar-width: none;
        }
        .movies-pill-tabs::-webkit-scrollbar { display: none; }
        .movies-pill-tab {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 7px 14px;
          border-radius: 99px;
          background: transparent;
          color: rgba(255, 255, 255, 0.56);
          font-size: 0.81rem;
          font-weight: 500;
          white-space: nowrap;
          transition: all 0.18s ease;
        }
        .movies-pill-tabs.compact .movies-pill-tab {
          padding: 6px 12px;
          font-size: 0.77rem;
        }
        .movies-pill-tab:hover {
          color: #ffffff;
          background: rgba(255, 255, 255, 0.08);
        }
        .movies-pill-tab.active {
          background: rgba(255, 255, 255, 0.13);
          color: #ffffff;
          font-weight: 600;
        }
        .movies-right-filters {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
        }
        .movies-year-pill {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          height: 40px;
          padding: 0 14px;
          border-radius: 99px;
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.08);
          color: rgba(255, 255, 255, 0.72);
          font-size: 0.8rem;
        }
        .movies-year-pill select {
          background: transparent;
          border: none;
          outline: none;
          color: #ffffff;
          font-family: inherit;
          font-size: 0.8rem;
          font-weight: 600;
          cursor: pointer;
        }
        .movies-year-pill select option {
          background: #121215;
          color: #ffffff;
        }
        .movies-reset-pill {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          height: 40px;
          padding: 0 14px;
          border-radius: 99px;
          background: rgba(229, 9, 20, 0.14);
          border: 1px solid rgba(229, 9, 20, 0.35);
          color: #ff6b73;
          font-size: 0.8rem;
          font-weight: 600;
          transition: all 0.18s ease;
        }
        .movies-reset-pill:hover {
          background: rgba(229, 9, 20, 0.24);
          color: #ffffff;
        }

        /* Scrollable Genre Pill Strip */
        .movies-genre-strip {
          display: flex;
          align-items: center;
          gap: 8px;
          overflow-x: auto;
          padding: 4px 2px 18px;
          margin-bottom: 10px;
          scrollbar-width: none;
        }
        .movies-genre-strip::-webkit-scrollbar { display: none; }
        .movies-genre-pill {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 8px 14px;
          border-radius: 99px;
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.08);
          color: rgba(255, 255, 255, 0.65);
          font-size: 0.8rem;
          font-weight: 500;
          white-space: nowrap;
          flex-shrink: 0;
          transition: all 0.18s ease;
        }
        .movies-genre-pill ion-icon {
          font-size: 0.92rem;
          opacity: 0.78;
        }
        .movies-genre-pill:hover {
          background: rgba(255, 255, 255, 0.09);
          border-color: rgba(255, 255, 255, 0.16);
          color: #ffffff;
        }
        .movies-genre-pill.active {
          background: rgba(229, 9, 20, 0.18);
          border-color: rgba(229, 9, 20, 0.55);
          color: #ffffff;
          font-weight: 600;
        }
        .movies-genre-pill.active ion-icon {
          color: #ff4d57;
          opacity: 1;
        }

        .movies-grid-header {
          margin-bottom: 6px;
        }

        /* Skeleton Loading Grid */
        .movies-skeleton-card {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .movies-skeleton-thumb {
          width: 100%;
          aspect-ratio: 16 / 9;
          border-radius: 10px;
          background: linear-gradient(
            90deg,
            rgba(255, 255, 255, 0.04) 25%,
            rgba(255, 255, 255, 0.08) 50%,
            rgba(255, 255, 255, 0.04) 75%
          );
          background-size: 200% 100%;
          animation: moviesShimmer 1.3s infinite linear;
        }
        .movies-skeleton-title {
          width: 72%;
          height: 14px;
          border-radius: 99px;
          background: rgba(255, 255, 255, 0.06);
        }
        .movies-skeleton-meta {
          width: 45%;
          height: 11px;
          border-radius: 99px;
          background: rgba(255, 255, 255, 0.04);
        }
        @keyframes moviesShimmer {
          from { background-position: 200% 0; }
          to { background-position: -200% 0; }
        }

        .movies-empty-state {
          text-align: center;
          padding: 70px 20px;
          border-radius: 16px;
          background: rgba(255, 255, 255, 0.02);
          border: 1px solid rgba(255, 255, 255, 0.06);
          margin-top: 16px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 10px;
        }
        .movies-empty-state > ion-icon {
          font-size: 2.5rem;
          color: rgba(255, 255, 255, 0.25);
        }
        .movies-empty-state h3 {
          margin: 0;
          font-size: 1.15rem;
          color: #ffffff;
        }
        .movies-empty-state p {
          margin: 0 0 8px;
          font-size: 0.85rem;
          color: var(--text-secondary);
        }

        .movies-load-more {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          padding: 32px 0 10px;
          color: rgba(255, 255, 255, 0.6);
          font-size: 0.85rem;
          font-weight: 500;
        }
        .movies-load-more ion-icon {
          font-size: 1.25rem;
          color: #e50914;
        }

        @media (max-width: 768px) {
          .movies-spotlight {
            min-height: 360px;
            padding-bottom: 28px;
          }
          .movies-spotlight-logo {
            max-height: 54px;
            max-width: 220px;
          }
          .movies-controls-bar {
            align-items: stretch;
          }
        }
      `}</style>
    </div>
  );
}
