"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const SEARCH_TABS = [
  { id: "All",    label: "All",    icon: "sparkles-outline" },
  { id: "Movies", label: "Movies", icon: "film-outline" },
  { id: "Shows",  label: "Shows",  icon: "tv-outline" },
  { id: "Anime",  label: "Anime",  icon: "planet-outline" },
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchFocused, setSearchFocused] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchTab, setSearchTab] = useState("All");
  const [recentSearches, setRecentSearches] = useState([]);
  const [popularCache, setPopularCache] = useState({});
  const [popularLoading, setPopularLoading] = useState(false);

  const searchInputRef = useRef(null);
  const liveResultsRef = useRef(null);
  const searchBarRef = useRef(null);
  const searchTimeoutRef = useRef(null);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 30);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    setRecentSearches(JSON.parse(localStorage.getItem("recentSearches")) || []);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && (searchFocused || mobileSearchOpen)) {
        setSearchFocused(false);
        setMobileSearchOpen(false);
        searchInputRef.current?.blur();
        return;
      }
      if (
        (e.key === "s" || e.key === "/") &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        e.target.tagName !== "INPUT" &&
        e.target.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchFocused(true);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [searchFocused, mobileSearchOpen]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        liveResultsRef.current &&
        !liveResultsRef.current.contains(e.target) &&
        searchBarRef.current &&
        !searchBarRef.current.contains(e.target)
      ) {
        setSearchFocused(false);
      }
    };
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, []);

  // Fetch popular suggestions for the active tab when dropdown opens with empty query
  useEffect(() => {
    if (!searchFocused || searchQuery.trim().length > 2) return;
    if (popularCache[searchTab]) return;

    let cancelled = false;
    setPopularLoading(true);

    const endpoint =
      searchTab === "Shows"
        ? "/api/discover?type=tv&page=1"
        : searchTab === "Anime"
          ? "/api/discover?type=tv&category=anime&page=1"
          : "/api/discover?type=movie&page=1";

    fetch(endpoint)
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        const picks = (data.results || [])
          .filter((item) => item.backdrop_path || item.poster_path)
          .slice(0, 4)
          .map((item) => ({
            ...item,
            media_type:
              searchTab === "Shows" || searchTab === "Anime" ? "tv" : "movie",
          }));
        setPopularCache((prev) => ({ ...prev, [searchTab]: picks }));
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setPopularLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [searchFocused, searchTab, searchQuery, popularCache]);

  // Live multi-search when typing > 2 chars
  useEffect(() => {
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    if (searchQuery.trim().length > 2) {
      searchTimeoutRef.current = setTimeout(async () => {
        setSearchLoading(true);
        try {
          const res = await fetch(`/api/search?q=${encodeURIComponent(searchQuery)}`);
          const data = await res.json();
          if (data.results && data.results.length > 0) {
            setSearchResults(
              data.results.filter((i) => i.media_type !== "person").slice(0, 12)
            );
          } else {
            setSearchResults([]);
          }
        } catch {
          setSearchResults([]);
        } finally {
          setSearchLoading(false);
        }
      }, 320);
    } else {
      setSearchResults([]);
    }
    return () => clearTimeout(searchTimeoutRef.current);
  }, [searchQuery]);

  const filteredResults = searchResults
    .filter((item) => {
      const itemType = item.media_type || (item.title ? "movie" : "tv");
      if (searchTab === "Movies") return itemType === "movie";
      if (searchTab === "Shows") return itemType === "tv";
      if (searchTab === "Anime") return Array.isArray(item.genre_ids) && item.genre_ids.includes(16);
      return true;
    })
    .slice(0, 6);

  const saveRecent = (q) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    const prev = JSON.parse(localStorage.getItem("recentSearches")) || [];
    const next = [trimmed, ...prev.filter((r) => r !== trimmed)].slice(0, 6);
    localStorage.setItem("recentSearches", JSON.stringify(next));
    setRecentSearches(next);
  };

  const removeRecent = (term) => {
    const next = recentSearches.filter((r) => r !== term);
    setRecentSearches(next);
    localStorage.setItem("recentSearches", JSON.stringify(next));
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      saveRecent(searchQuery);
      setSearchFocused(false);
      setMobileSearchOpen(false);
      router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const handleSearchItemClick = (title) => {
    if (title) saveRecent(title);
    setSearchFocused(false);
    setMobileSearchOpen(false);
    setSearchQuery("");
  };

  const navLinks = [
    { href: "/",          label: "Home",      icon: "home-outline",        iconActive: "home" },
    { href: "/movies",    label: "Movies",    icon: "film-outline",        iconActive: "film" },
    { href: "/tv",        label: "Shows",     icon: "tv-outline",          iconActive: "tv" },
    { href: "/genres",    label: "Genres",    icon: "apps-outline",        iconActive: "apps" },
    { href: "/trending",  label: "Trending",  icon: "trending-up-outline", iconActive: "trending-up" },
    { href: "/favorites", label: "Watchlist", icon: "bookmark-outline",    iconActive: "bookmark" },
  ];

  const activePopular = popularCache[searchTab] || [];

  return (
    <nav className={`navbar ${scrolled ? "scrolled" : ""}`} id="navbar">
      <div className="container nav-container">
        <Link href="/" className="brand" onClick={() => setMobileMenuOpen(false)}>
          <img src="/Plotoryx-Logo.png" alt="Plotoryx" className="brand-logo-img" />
          <span>Plotoryx</span>
        </Link>

        <div className={`nav-links-pill ${mobileMenuOpen ? "active" : ""}`} id="navLinksPill">
          <ul className="nav-links" id="navLinks">
            {navLinks.map(({ href, label, icon, iconActive }) => {
              const isActive = pathname === href;
              return (
                <li key={href}>
                  <Link
                    href={href}
                    className={isActive ? "active" : ""}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <ion-icon name={isActive ? iconActive : icon}></ion-icon>
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="nav-actions">
          <div
            className={`search-bar ${mobileSearchOpen ? "active" : ""} ${searchFocused ? "focused" : ""}`}
            id="searchBar"
            ref={searchBarRef}
          >
            <button
              type="button"
              className="mobile-search-trigger"
              id="mobileSearchTrigger"
              onClick={() => {
                setMobileSearchOpen(true);
                setSearchFocused(true);
                setTimeout(() => searchInputRef.current?.focus(), 100);
              }}
            >
              <ion-icon name="search-outline"></ion-icon>
              <span>Search</span>
            </button>

            <form onSubmit={handleSearchSubmit} id="searchForm">
              <span className="search-input-icon">
                <ion-icon name="search-outline"></ion-icon>
              </span>
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Search movies, shows..."
                id="searchInput"
                autoComplete="off"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
              />
              {searchQuery ? (
                <div className="search-right-actions">
                  <button
                    type="button"
                    className="close-search-btn"
                    id="closeSearchBtn"
                    aria-label="Clear search"
                    onClick={() => {
                      setSearchQuery("");
                      searchInputRef.current?.focus();
                    }}
                  >
                    <ion-icon name="close-outline"></ion-icon>
                  </button>
                  <button type="submit" className="search-go-pill" aria-label="Search">
                    <span>Go</span>
                    <ion-icon name="arrow-forward-outline"></ion-icon>
                  </button>
                </div>
              ) : (
                <kbd className="search-kbd" title="Press S to search">S</kbd>
              )}
              {mobileSearchOpen && (
                <button
                  type="button"
                  className="mobile-close-search"
                  aria-label="Close mobile search"
                  onClick={() => {
                    setMobileSearchOpen(false);
                    setSearchFocused(false);
                  }}
                >
                  <ion-icon name="close-outline"></ion-icon>
                </button>
              )}
            </form>

            {searchFocused && (
              <div className="search-dropdown" ref={liveResultsRef}>
                {/* Filter tabs */}
                <div className="search-tabs-wrap">
                  <div className="search-tabs">
                    {SEARCH_TABS.map(({ id, label, icon }) => (
                      <button
                        key={id}
                        type="button"
                        className={`search-tab-btn ${searchTab === id ? "active" : ""}`}
                        onClick={() => setSearchTab(id)}
                      >
                        <ion-icon name={icon}></ion-icon>
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Idle State: Recent Chips + Popular Visual Grid */}
                {searchQuery.trim().length <= 2 && (
                  <div className="search-idle-body">
                    {recentSearches.length > 0 && (
                      <div className="search-recents-section">
                        <div className="search-section-header">
                          <span className="search-section-label">Recent Searches</span>
                          <button
                            type="button"
                            className="search-clear-btn"
                            onClick={() => {
                              setRecentSearches([]);
                              localStorage.removeItem("recentSearches");
                            }}
                          >
                            Clear all
                          </button>
                        </div>
                        <div className="search-recent-chips">
                          {recentSearches.map((term) => (
                            <div
                              key={term}
                              className="search-recent-chip"
                              onClick={() => {
                                setSearchQuery(term);
                                setSearchFocused(true);
                                searchInputRef.current?.focus();
                              }}
                            >
                              <ion-icon name="time-outline"></ion-icon>
                              <span className="search-recent-chip-text">{term}</span>
                              <button
                                type="button"
                                className="search-recent-remove"
                                aria-label={`Remove ${term}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  removeRecent(term);
                                }}
                              >
                                <ion-icon name="close-outline"></ion-icon>
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="search-popular-section">
                      <div className="search-section-header">
                        <span className="search-section-label">
                          Popular {searchTab === "All" ? "Now" : searchTab}
                        </span>
                        <Link
                          href={searchTab === "Shows" ? "/tv" : searchTab === "Anime" ? "/genres" : "/trending"}
                          className="search-clear-btn"
                          onClick={() => {
                            setSearchFocused(false);
                            setMobileSearchOpen(false);
                          }}
                        >
                          Browse all
                        </Link>
                      </div>

                      {popularLoading && activePopular.length === 0 ? (
                        <div className="search-popular-grid">
                          {[0, 1, 2, 3].map((idx) => (
                            <div key={idx} className="search-pop-skeleton" />
                          ))}
                        </div>
                      ) : (
                        <div className="search-popular-grid">
                          {activePopular.map((item) => {
                            const itemTitle = item.title || item.name;
                            const itemType =
                              item.media_type === "tv" || (!item.title && item.name)
                                ? "tv"
                                : "movie";
                            const year = (item.release_date || item.first_air_date || "").substring(0, 4);
                            const rating = item.vote_average
                              ? (Math.round(item.vote_average * 10) / 10).toFixed(1)
                              : null;
                            const imgUrl = item.backdrop_path
                              ? `https://image.tmdb.org/t/p/w500${item.backdrop_path}`
                              : item.poster_path
                                ? `https://image.tmdb.org/t/p/w342${item.poster_path}`
                                : "";

                            return (
                              <Link
                                key={`pop-${itemType}-${item.id}`}
                                href={`/details?id=${item.id}&type=${itemType}`}
                                className="search-pop-card"
                                onClick={() => handleSearchItemClick(itemTitle)}
                              >
                                {imgUrl && <img src={imgUrl} alt={itemTitle} />}
                                <div className="search-pop-scrim" />
                                <div className="search-pop-info">
                                  <div className="search-pop-title">{itemTitle}</div>
                                  <div className="search-pop-meta">
                                    {rating && (
                                      <span className="srm-rating">
                                        <ion-icon name="star"></ion-icon> {rating}
                                      </span>
                                    )}
                                    {year && <span>{year}</span>}
                                  </div>
                                </div>
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Live Results State */}
                {searchQuery.trim().length > 2 && (
                  <div className="search-results-list">
                    {searchLoading && (
                      <div className="search-skeleton-list">
                        {[0, 1, 2, 3].map((i) => (
                          <div key={i} className="search-skeleton-row">
                            <div className="search-skeleton-thumb" />
                            <div className="search-skeleton-lines">
                              <div className="search-skeleton-line wide" />
                              <div className="search-skeleton-line short" />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {!searchLoading && filteredResults.length === 0 && (
                      <div className="search-empty-box">
                        <ion-icon name="search-outline"></ion-icon>
                        <div className="search-empty-title">
                          No {searchTab !== "All" ? searchTab.toLowerCase() + " " : ""}matches found
                        </div>
                        <div className="search-empty-sub">
                          Try another keyword or switch filter tabs above
                        </div>
                      </div>
                    )}

                    {!searchLoading &&
                      filteredResults.map((item, idx) => {
                        const itemTitle = item.title || item.name;
                        const itemType =
                          item.media_type === "tv" || (!item.title && item.name)
                            ? "tv"
                            : "movie";
                        const year = (item.release_date || item.first_air_date || "").substring(0, 4);
                        const rating = item.vote_average
                          ? (Math.round(item.vote_average * 10) / 10).toFixed(1)
                          : null;
                        const thumbUrl = item.backdrop_path
                          ? `https://image.tmdb.org/t/p/w300${item.backdrop_path}`
                          : item.poster_path
                            ? `https://image.tmdb.org/t/p/w185${item.poster_path}`
                            : "";

                        return (
                          <Link
                            key={`${itemType}-${item.id}`}
                            href={`/details?id=${item.id}&type=${itemType}`}
                            className={`search-result-item ${idx === 0 ? "top-hit" : ""}`}
                            onClick={() => handleSearchItemClick(itemTitle)}
                          >
                            <div className="search-result-thumb">
                              {thumbUrl ? (
                                <img src={thumbUrl} alt={itemTitle} />
                              ) : (
                                <ion-icon name="film-outline"></ion-icon>
                              )}
                            </div>
                            <div className="search-result-info">
                              <div className="search-result-title">{itemTitle}</div>
                              {item.overview && (
                                <div className="search-result-overview">{item.overview}</div>
                              )}
                              <div className="search-result-meta">
                                {rating && (
                                  <span className="srm-rating">
                                    <ion-icon name="star"></ion-icon> {rating}
                                  </span>
                                )}
                                {year && <span>{year}</span>}
                                <span className="srm-type">
                                  {itemType === "movie" ? "Movie" : "TV"}
                                </span>
                              </div>
                            </div>
                            <span className="search-result-arrow">
                              <ion-icon name="chevron-forward-outline"></ion-icon>
                            </span>
                          </Link>
                        );
                      })}

                    {!searchLoading && filteredResults.length > 0 && (
                      <button
                        type="button"
                        className="search-see-all-btn"
                        onClick={handleSearchSubmit}
                      >
                        <span>See all results for &ldquo;{searchQuery.trim()}&rdquo;</span>
                        <span className="search-see-all-right">
                          <kbd>Enter</kbd>
                          <ion-icon name="arrow-forward-outline"></ion-icon>
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div
            className={`burger-menu ${mobileMenuOpen ? "active" : ""}`}
            id="burgerMenu"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            <span></span>
            <span></span>
            <span></span>
          </div>
        </div>
      </div>
    </nav>
  );
}
