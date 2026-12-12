"use client";

import { Fragment, useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import MovieCard from "@/components/MovieCard";
import { formatReleaseDate, isComingSoon } from "@/config/tmdb";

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

const TV_GENRES = [
  { id: "",      name: "All Genres",         icon: "apps-outline" },
  { id: "10759", name: "Action & Adventure", icon: "flame-outline" },
  { id: "16",    name: "Animation",          icon: "color-palette-outline" },
  { id: "35",    name: "Comedy",             icon: "happy-outline" },
  { id: "80",    name: "Crime",              icon: "shield-half-outline" },
  { id: "99",    name: "Documentary",        icon: "videocam-outline" },
  { id: "18",    name: "Drama",              icon: "film-outline" },
  { id: "10751", name: "Family",             icon: "people-outline" },
  { id: "10762", name: "Kids",               icon: "balloon-outline" },
  { id: "9648",  name: "Mystery",            icon: "eye-outline" },
  { id: "10764", name: "Reality",            icon: "trophy-outline" },
  { id: "10765", name: "Sci-Fi & Fantasy",   icon: "planet-outline" },
  { id: "10768", name: "War & Politics",     icon: "ribbon-outline" },
  { id: "37",    name: "Western",            icon: "trail-sign-outline" },
];

const LIST_TABS_BY_MODE = {
  movie: [
    { id: "popular",     label: "Popular",     icon: "flame-outline" },
    { id: "top_rated",   label: "Top Rated",   icon: "star-outline" },
    { id: "now_playing", label: "Now Playing", icon: "play-circle-outline" },
    { id: "upcoming",    label: "Upcoming",    icon: "calendar-outline" },
  ],
  tv: [
    { id: "popular",      label: "Popular",      icon: "flame-outline" },
    { id: "top_rated",    label: "Top Rated",    icon: "star-outline" },
    { id: "on_the_air",   label: "On The Air",   icon: "radio-outline" },
    { id: "airing_today", label: "Airing Today", icon: "tv-outline" },
  ],
  anime: [
    { id: "popular",   label: "Popular",   icon: "flame-outline" },
    { id: "top_rated", label: "Top Rated", icon: "star-outline" },
  ],
};

const ANIME_MEDIA_TABS = [
  { id: "tv",    label: "Series", icon: "tv-outline" },
  { id: "movie", label: "Movies", icon: "film-outline" },
];

const TV_CATEGORIES = [
  { id: "",       label: "All Shows" },
  { id: "kdrama", label: "K-Drama" },
  { id: "cdrama", label: "C-Drama" },
  { id: "jdrama", label: "J-Drama" },
  { id: "anime",  label: "Anime" },
];

const TRENDING_MEDIA_TABS = [
  { id: "all",   label: "All",      icon: "sparkles-outline" },
  { id: "movie", label: "Movies",   icon: "film-outline" },
  { id: "tv",    label: "TV Shows", icon: "tv-outline" },
];

const TRENDING_WINDOWS = [
  { id: "day",  label: "Today" },
  { id: "week", label: "This Week" },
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

export default function CatalogClient({
  mode = "movie",
  initialItems = [],
  initialGenre = "",
  initialCategory = "",
  initialList = "popular",
  initialRating = "",
  initialYear = "",
  initialMedia = "all",
  initialWindow = "day",
  featuredMeta = null,
  totalPages = 1,
}) {
  const router = useRouter();
  const isTrending = mode === "trending";
  const isAnime = mode === "anime";
  const isTv = mode === "tv";

  const [items, setItems] = useState(initialItems);
  const [selectedGenre, setSelectedGenre] = useState(initialGenre);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedList, setSelectedList] = useState(initialList);
  const [selectedRating, setSelectedRating] = useState(initialRating);
  const [selectedYear, setSelectedYear] = useState(initialYear);
  const [selectedMedia, setSelectedMedia] = useState(initialMedia);
  const [selectedWindow, setSelectedWindow] = useState(initialWindow);

  const genres = isAnime
    ? (selectedMedia === "movie" ? MOVIE_GENRES : TV_GENRES).filter((g) => g.id !== "16")
    : isTv
      ? TV_GENRES
      : MOVIE_GENRES;
  const listTabs = LIST_TABS_BY_MODE[mode] || [];

  const [currentPage, setCurrentPage] = useState(1);
  const [maxPages, setMaxPages] = useState(totalPages || 1);
  const [filterLoading, setFilterLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const sentinelRef = useRef(null);

  useEffect(() => {
    setItems(initialItems);
    setSelectedGenre(initialGenre);
    setSelectedCategory(initialCategory);
    setSelectedList(initialList);
    setSelectedRating(initialRating);
    setSelectedYear(initialYear);
    setSelectedMedia(initialMedia);
    setSelectedWindow(initialWindow);
    setCurrentPage(1);
    setMaxPages(totalPages || 1);
  }, [
    initialItems,
    initialGenre,
    initialCategory,
    initialList,
    initialRating,
    initialYear,
    initialMedia,
    initialWindow,
    totalPages,
  ]);

  const buildApiQuery = useCallback(
    (state, page = 1) => {
      const params = new URLSearchParams();
      params.set("type", mode);
      params.set("page", String(page));

      if (isTrending) {
        params.set("media", state.media);
        params.set("window", state.window);
        return params.toString();
      }

      if (isAnime) params.set("media", state.media === "movie" ? "movie" : "tv");
      if (state.list && state.list !== "popular") params.set("list", state.list);
      if (isTv && state.category) params.set("category", state.category);
      if (state.genre) params.set("genre", state.genre);
      if (state.rating) params.set("min_rating", state.rating);
      if (state.year) params.set("year", state.year);
      return params.toString();
    },
    [mode, isTrending, isAnime, isTv]
  );

  const buildBrowserPath = useCallback(
    (state) => {
      const basePath = isTrending
        ? "/trending"
        : isAnime
          ? "/anime"
          : isTv
            ? "/tv"
            : "/movies";
      const params = new URLSearchParams();

      if (isTrending) {
        if (state.media !== "all") params.set("media", state.media);
        if (state.window !== "day") params.set("window", state.window);
      } else {
        if (isAnime && state.media === "movie") params.set("media", "movie");
        if (state.list && state.list !== "popular") params.set("list", state.list);
        if (isTv && state.category) params.set("category", state.category);
        if (state.genre) params.set("genre", state.genre);
        if (state.rating) params.set("rating", state.rating);
        if (state.year) params.set("year", state.year);
      }

      const qs = params.toString();
      return qs ? `${basePath}?${qs}` : basePath;
    },
    [isTrending, isAnime, isTv]
  );

  const syncUrlAndFetch = useCallback(
    async (nextState) => {
      setFilterLoading(true);
      router.replace(buildBrowserPath(nextState), { scroll: false });

      try {
        const res = await fetch(`/api/discover?${buildApiQuery(nextState, 1)}`);
        const data = await res.json();
        setItems(data.results || []);
        setCurrentPage(1);
        setMaxPages(data.total_pages || 1);
      } catch (err) {
        console.error("Failed to load catalog items:", err);
      } finally {
        setFilterLoading(false);
      }
    },
    [buildApiQuery, buildBrowserPath, router]
  );

  const updateFilter = (patch) => {
    const nextState = {
      genre: patch.genre !== undefined ? patch.genre : selectedGenre,
      category: patch.category !== undefined ? patch.category : selectedCategory,
      list: patch.list !== undefined ? patch.list : selectedList,
      rating: patch.rating !== undefined ? patch.rating : selectedRating,
      year: patch.year !== undefined ? patch.year : selectedYear,
      media: patch.media !== undefined ? patch.media : selectedMedia,
      window: patch.window !== undefined ? patch.window : selectedWindow,
    };
    setSelectedGenre(nextState.genre);
    setSelectedCategory(nextState.category);
    setSelectedList(nextState.list);
    setSelectedRating(nextState.rating);
    setSelectedYear(nextState.year);
    setSelectedMedia(nextState.media);
    setSelectedWindow(nextState.window);

    // Client-only rating filter in trending mode doesn't need refetch
    if (
      isTrending &&
      patch.rating !== undefined &&
      patch.media === undefined &&
      patch.window === undefined
    ) {
      return;
    }

    syncUrlAndFetch(nextState);
  };

  const resetFilters = () => {
    updateFilter({
      genre: "",
      category: "",
      list: "popular",
      rating: "",
      year: "",
      media: isAnime ? "tv" : "all",
      window: "day",
    });
  };

  const loadNextPage = useCallback(async () => {
    if (loadingMore || filterLoading || currentPage >= maxPages) return;
    setLoadingMore(true);
    const nextPage = currentPage + 1;
    try {
      const apiQs = buildApiQuery(
        {
          genre: selectedGenre,
          category: selectedCategory,
          list: selectedList,
          rating: selectedRating,
          year: selectedYear,
          media: selectedMedia,
          window: selectedWindow,
        },
        nextPage
      );
      const res = await fetch(`/api/discover?${apiQs}`);
      const data = await res.json();
      if (data.results && data.results.length > 0) {
        setItems((prev) => [...prev, ...data.results]);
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
    buildApiQuery,
    selectedGenre,
    selectedCategory,
    selectedList,
    selectedRating,
    selectedYear,
    selectedMedia,
    selectedWindow,
  ]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) loadNextPage();
      },
      { rootMargin: "350px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [loadNextPage]);

  const displayedItems =
    isTrending && selectedRating
      ? items.filter((i) => (i.vote_average || 0) >= Number(selectedRating))
      : items;

  const activeGenreObj = genres.find((g) => g.id === selectedGenre);
  const activeCatObj = TV_CATEGORIES.find((c) => c.id === selectedCategory);
  const activeListObj = listTabs.find((t) => t.id === selectedList) || listTabs[0];

  const hasAnyFilter = isTrending
    ? Boolean(selectedMedia !== "all" || selectedWindow !== "day" || selectedRating)
    : isAnime
      ? Boolean(
          selectedGenre ||
            selectedRating ||
            selectedYear ||
            selectedList !== "popular" ||
            selectedMedia === "movie"
        )
      : Boolean(
          selectedGenre ||
            selectedCategory ||
            selectedRating ||
            selectedYear ||
            selectedList !== "popular"
        );

  let pageHeading = "Popular Movies";
  if (isTrending) {
    const mediaLabel =
      selectedMedia === "movie"
        ? "Movies"
        : selectedMedia === "tv"
          ? "TV Shows"
          : "All Titles";
    pageHeading =
      selectedWindow === "week"
        ? `Trending This Week · ${mediaLabel}`
        : `Trending Today · ${mediaLabel}`;
  } else if (isAnime) {
    const mediaLabel = selectedMedia === "movie" ? "Anime Movies" : "Anime Series";
    pageHeading =
      selectedGenre && activeGenreObj
        ? `${activeGenreObj.name} ${mediaLabel}`
        : `${activeListObj?.label || "Popular"} ${mediaLabel}`;
  } else if (isTv) {
    if (selectedCategory && activeCatObj?.id) {
      pageHeading =
        selectedGenre && activeGenreObj
          ? `${activeCatObj.label} · ${activeGenreObj.name}`
          : activeCatObj.label;
    } else if (selectedGenre && activeGenreObj) {
      pageHeading = `${activeGenreObj.name} TV Shows`;
    } else {
      pageHeading = `${activeListObj?.label || "Popular"} TV Shows`;
    }
  } else {
    pageHeading =
      selectedGenre && activeGenreObj
        ? `${activeGenreObj.name} Movies`
        : `${activeListObj?.label || "Popular"} Movies`;
  }

  const featuredItem =
    displayedItems.find((m) => m.backdrop_path) || displayedItems[0] || null;
  const featuredType = featuredItem
    ? featuredItem.media_type === "tv" || (!featuredItem.title && featuredItem.name)
      ? "tv"
      : isTv || (isAnime && selectedMedia !== "movie")
        ? "tv"
        : "movie"
    : isTv || (isAnime && selectedMedia !== "movie")
      ? "tv"
      : "movie";
  const featuredLogo =
    featuredItem && featuredMeta?.id === featuredItem.id ? featuredMeta.logoUrl : "";
  const featuredGenres =
    featuredItem && featuredMeta?.id === featuredItem.id ? featuredMeta.genres : [];
  const featuredBg = featuredItem?.backdrop_path
    ? `https://image.tmdb.org/t/p/original${featuredItem.backdrop_path}`
    : "";
  const featuredTitle = featuredItem?.title || featuredItem?.name || pageHeading;
  const featuredRating =
    featuredItem?.vote_average && featuredItem.vote_average > 0
      ? (Math.round(featuredItem.vote_average * 10) / 10).toFixed(1)
      : null;
  const featuredDate =
    featuredItem?.release_date || featuredItem?.first_air_date || "";
  const featuredYear = featuredDate ? featuredDate.slice(0, 4) : "";
  const featuredComingSoon = isComingSoon(featuredItem);

  const spotlightBadgeText = isTrending
    ? `#1 Trending ${selectedWindow === "week" ? "This Week" : "Today"}`
    : isAnime
      ? selectedGenre && activeGenreObj
        ? `Featured Anime · ${activeGenreObj.name}`
        : `Featured · ${activeListObj?.label || "Popular"} Anime`
      : isTv
        ? selectedCategory && activeCatObj?.id
          ? `Featured · ${activeCatObj.label}`
          : selectedGenre && activeGenreObj
            ? `Featured in ${activeGenreObj.name}`
            : `Featured · ${activeListObj?.label || "Popular"}`
        : selectedGenre && activeGenreObj
          ? `Featured in ${activeGenreObj.name}`
          : `Featured · ${activeListObj?.label || "Popular"}`;

  return (
    <div className="catalog-page">
      {/* Compact Cinematic Spotlight Banner */}
      {featuredItem && (
        <section
          className="catalog-spotlight"
          style={
            featuredBg ? { backgroundImage: `url('${featuredBg}')` } : undefined
          }
        >
          <div className="catalog-spotlight-scrim" />
          <div className="container catalog-spotlight-inner">
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "14px" }}>
              <div className="catalog-spotlight-badge" style={{ marginBottom: 0 }}>
                <span className="catalog-badge-dot" />
                <span>{spotlightBadgeText}</span>
              </div>
              {featuredComingSoon && (
                <span className="spotlight-coming-soon-pill">
                  Coming Soon{featuredDate ? ` · ${formatReleaseDate(featuredDate)}` : ""}
                </span>
              )}
            </div>

            {featuredLogo ? (
              <img
                src={featuredLogo}
                alt={featuredTitle}
                className="catalog-spotlight-logo"
              />
            ) : (
              <h1 className="catalog-spotlight-title">{featuredTitle}</h1>
            )}

            <div className="catalog-spotlight-meta">
              {featuredRating && (
                <span className="csm-rating">
                  <ion-icon name="star"></ion-icon> {featuredRating}
                </span>
              )}
              {featuredYear && (
                <>
                  {featuredRating && (
                    <span className="csm-dot" aria-hidden="true">
                      &middot;
                    </span>
                  )}
                  <span>{featuredYear}</span>
                </>
              )}
              {(featuredRating || featuredYear) && (
                <span className="csm-dot" aria-hidden="true">
                  &middot;
                </span>
              )}
              <span>{featuredType === "tv" ? "TV Series" : "Movie"}</span>
              {featuredGenres.map((g) => (
                <Fragment key={g}>
                  <span className="csm-dot" aria-hidden="true">
                    &middot;
                  </span>
                  <span>{g}</span>
                </Fragment>
              ))}
            </div>

            {featuredItem.overview && (
              <p className="catalog-spotlight-overview">
                {featuredItem.overview}
              </p>
            )}

            <div className="catalog-spotlight-actions">
              <Link
                href={`/watch?id=${featuredItem.id}&type=${featuredType}`}
                className="btn netflix-btn-play"
              >
                <ion-icon name="play" style={{ fontSize: "1.1rem" }}></ion-icon>
                Play
              </Link>
              <Link
                href={`/details?id=${featuredItem.id}&type=${featuredType}`}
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
      <div className="container catalog-body">
        {/* Top Glass Controls Bar */}
        <div className="catalog-controls-bar">
          {isTrending ? (
            <div
              className="catalog-pill-tabs"
              role="tablist"
              aria-label="Trending media type"
            >
              {TRENDING_MEDIA_TABS.map(({ id, label, icon }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={selectedMedia === id}
                  className={`catalog-pill-tab ${selectedMedia === id ? "active" : ""}`}
                  onClick={() => updateFilter({ media: id })}
                >
                  <ion-icon name={icon}></ion-icon>
                  <span>{label}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="catalog-pill-tabs" role="tablist" aria-label="Catalog lists">
              {listTabs.map(({ id, label, icon }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={selectedList === id}
                  className={`catalog-pill-tab ${selectedList === id ? "active" : ""}`}
                  onClick={() => updateFilter({ list: id })}
                >
                  <ion-icon name={icon}></ion-icon>
                  <span>{label}</span>
                </button>
              ))}
            </div>
          )}

          <div className="catalog-right-filters">
            {isAnime && (
              <div className="catalog-pill-tabs compact" aria-label="Anime format">
                {ANIME_MEDIA_TABS.map(({ id, label, icon }) => (
                  <button
                    key={id}
                    type="button"
                    className={`catalog-pill-tab ${
                      (selectedMedia === "movie" ? "movie" : "tv") === id ? "active" : ""
                    }`}
                    onClick={() => updateFilter({ media: id, genre: "" })}
                  >
                    <ion-icon name={icon}></ion-icon>
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            )}

            {isTrending && (
              <div className="catalog-pill-tabs compact" aria-label="Time window">
                {TRENDING_WINDOWS.map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    className={`catalog-pill-tab ${selectedWindow === id ? "active" : ""}`}
                    onClick={() => updateFilter({ window: id })}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            <div className="catalog-pill-tabs compact" aria-label="Minimum rating">
              {RATING_OPTIONS.map(({ value, label }) => (
                <button
                  key={value || "any"}
                  type="button"
                  className={`catalog-pill-tab ${selectedRating === value ? "active" : ""}`}
                  onClick={() => updateFilter({ rating: value })}
                >
                  {label}
                </button>
              ))}
            </div>

            {!isTrending && (
              <div className="catalog-year-pill">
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
            )}

            {hasAnyFilter && (
              <button
                type="button"
                className="catalog-reset-pill"
                onClick={resetFilters}
              >
                <ion-icon name="refresh-outline"></ion-icon>
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* TV Regional / Anime Origin Pills */}
        {isTv && (
          <div className="catalog-origin-row">
            <div className="catalog-pill-tabs compact" aria-label="Show categories">
              {TV_CATEGORIES.map(({ id, label }) => (
                <button
                  key={id || "all-shows"}
                  type="button"
                  className={`catalog-pill-tab ${selectedCategory === id ? "active" : ""}`}
                  onClick={() => updateFilter({ category: id })}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Scrollable Genre Pill Strip (Movies & TV) */}
        {!isTrending && (
          <div className="catalog-genre-strip" role="region" aria-label="Genres">
            {genres.map(({ id, name, icon }) => (
              <button
                key={id || "all"}
                type="button"
                className={`catalog-genre-pill ${selectedGenre === id ? "active" : ""}`}
                onClick={() => updateFilter({ genre: id })}
              >
                <ion-icon name={icon}></ion-icon>
                <span>{name}</span>
              </button>
            ))}
          </div>
        )}

        {/* Section Header */}
        <div className="catalog-grid-header">
          <div className="section-heading" style={{ marginBottom: 0 }}>
            <h2 className="section-title">{pageHeading}</h2>
            <p className="section-subtitle">
              {selectedRating ? `${selectedRating}+ rated · ` : ""}
              {!isTrending && selectedYear
                ? `${YEAR_OPTIONS.find((y) => y.value === selectedYear)?.label} · `
                : ""}
              {displayedItems.length} titles loaded
            </p>
          </div>
        </div>

        {/* Catalog Grid */}
        {filterLoading ? (
          <div className="movie-grid">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="catalog-skeleton-card">
                <div className="catalog-skeleton-thumb" />
                <div className="catalog-skeleton-title" />
                <div className="catalog-skeleton-meta" />
              </div>
            ))}
          </div>
        ) : displayedItems.length > 0 ? (
          <div className="movie-grid">
            {displayedItems.map((item, idx) => (
              <MovieCard
                key={`${item.id}-${idx}`}
                item={item}
                rank={isTrending && !selectedRating && idx < 10 ? idx + 1 : undefined}
              />
            ))}
          </div>
        ) : (
          <div className="catalog-empty-state">
            <ion-icon name={isTv ? "tv-outline" : "film-outline"}></ion-icon>
            <h3>No titles match those filters</h3>
            <p>Try clearing a filter or switching tabs above.</p>
            <button type="button" className="catalog-reset-pill" onClick={resetFilters}>
              <ion-icon name="refresh-outline"></ion-icon>
              <span>Reset Filters</span>
            </button>
          </div>
        )}

        {/* Infinite Scroll Sentinel */}
        <div ref={sentinelRef} style={{ height: "1px" }} />
        {loadingMore && (
          <div className="catalog-load-more">
            <ion-icon name="sync-outline" className="spin"></ion-icon>
            <span>Loading more titles...</span>
          </div>
        )}
      </div>

      <style jsx>{`
        .catalog-page {
          min-height: 100vh;
          padding-bottom: 60px;
        }
        .catalog-spotlight {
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
        .catalog-spotlight-scrim {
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
        .catalog-spotlight-inner {
          position: relative;
          z-index: 2;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
        }
        .catalog-spotlight-badge {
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
        .catalog-badge-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #e50914;
          box-shadow: 0 0 8px rgba(229, 9, 20, 0.9);
        }
        .catalog-spotlight-logo {
          max-height: 76px;
          max-width: 310px;
          width: auto;
          object-fit: contain;
          object-position: left bottom;
          margin-bottom: 12px;
          filter: drop-shadow(0 4px 16px rgba(0, 0, 0, 0.7));
        }
        .catalog-spotlight-title {
          margin: 0 0 10px;
          font-family: 'Bebas Neue', var(--font-family-title), sans-serif;
          font-size: clamp(2.1rem, 4.2vw, 3.2rem);
          line-height: 1;
          letter-spacing: 1px;
          color: #ffffff;
        }
        .catalog-spotlight-meta {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 7px;
          margin-bottom: 10px;
          font-size: 0.82rem;
          color: rgba(255, 255, 255, 0.78);
        }
        .csm-dot {
          color: rgba(255, 255, 255, 0.45);
          font-weight: 700;
        }
        .csm-rating {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          font-weight: 700;
          color: #ffffff;
        }
        .csm-rating ion-icon {
          color: #e50914;
          font-size: 0.85rem;
        }
        .catalog-spotlight-overview {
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
        .catalog-spotlight-actions {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .catalog-body {
          padding-top: 8px;
        }
        .catalog-controls-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px;
          margin-bottom: 14px;
        }
        .catalog-pill-tabs {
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
        .catalog-pill-tabs::-webkit-scrollbar { display: none; }
        .catalog-pill-tab {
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
        .catalog-pill-tabs.compact .catalog-pill-tab {
          padding: 6px 12px;
          font-size: 0.77rem;
        }
        .catalog-pill-tab:hover {
          color: #ffffff;
          background: rgba(255, 255, 255, 0.08);
        }
        .catalog-pill-tab.active {
          background: rgba(255, 255, 255, 0.13);
          color: #ffffff;
          font-weight: 600;
        }
        .catalog-right-filters {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
        }
        .catalog-origin-row {
          margin-bottom: 12px;
        }
        .catalog-year-pill {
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
        .catalog-year-pill select {
          background: transparent;
          border: none;
          outline: none;
          color: #ffffff;
          font-family: inherit;
          font-size: 0.8rem;
          font-weight: 600;
          cursor: pointer;
        }
        .catalog-year-pill select option {
          background: #121215;
          color: #ffffff;
        }
        .catalog-reset-pill {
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
        .catalog-reset-pill:hover {
          background: rgba(229, 9, 20, 0.24);
          color: #ffffff;
        }

        .catalog-genre-strip {
          display: flex;
          align-items: center;
          gap: 8px;
          overflow-x: auto;
          padding: 4px 2px 18px;
          margin-bottom: 10px;
          scrollbar-width: none;
        }
        .catalog-genre-strip::-webkit-scrollbar { display: none; }
        .catalog-genre-pill {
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
        .catalog-genre-pill ion-icon {
          font-size: 0.92rem;
          opacity: 0.78;
        }
        .catalog-genre-pill:hover {
          background: rgba(255, 255, 255, 0.09);
          border-color: rgba(255, 255, 255, 0.16);
          color: #ffffff;
        }
        .catalog-genre-pill.active {
          background: rgba(229, 9, 20, 0.18);
          border-color: rgba(229, 9, 20, 0.55);
          color: #ffffff;
          font-weight: 600;
        }
        .catalog-genre-pill.active ion-icon {
          color: #ff4d57;
          opacity: 1;
        }

        .catalog-grid-header {
          margin-bottom: 6px;
        }
        .catalog-skeleton-card {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .catalog-skeleton-thumb {
          width: 100%;
          aspect-ratio: 2 / 3;
          border-radius: 10px;
          background: linear-gradient(
            90deg,
            rgba(255, 255, 255, 0.04) 25%,
            rgba(255, 255, 255, 0.08) 50%,
            rgba(255, 255, 255, 0.04) 75%
          );
          background-size: 200% 100%;
          animation: catalogShimmer 1.3s infinite linear;
        }
        .catalog-skeleton-title {
          width: 72%;
          height: 14px;
          border-radius: 99px;
          background: rgba(255, 255, 255, 0.06);
        }
        .catalog-skeleton-meta {
          width: 45%;
          height: 11px;
          border-radius: 99px;
          background: rgba(255, 255, 255, 0.04);
        }
        @keyframes catalogShimmer {
          from { background-position: 200% 0; }
          to { background-position: -200% 0; }
        }

        .catalog-empty-state {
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
        .catalog-empty-state > ion-icon {
          font-size: 2.5rem;
          color: rgba(255, 255, 255, 0.25);
        }
        .catalog-empty-state h3 {
          margin: 0;
          font-size: 1.15rem;
          color: #ffffff;
        }
        .catalog-empty-state p {
          margin: 0 0 8px;
          font-size: 0.85rem;
          color: var(--text-secondary);
        }
        .catalog-load-more {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          padding: 32px 0 10px;
          color: rgba(255, 255, 255, 0.6);
          font-size: 0.85rem;
          font-weight: 500;
        }
        .catalog-load-more ion-icon {
          font-size: 1.25rem;
          color: #e50914;
        }

        @media (max-width: 768px) {
          .catalog-spotlight {
            min-height: 360px;
            padding-bottom: 28px;
          }
          .catalog-spotlight-logo {
            max-height: 54px;
            max-width: 220px;
          }
          .catalog-controls-bar {
            align-items: stretch;
          }
        }
      `}</style>
    </div>
  );
}
