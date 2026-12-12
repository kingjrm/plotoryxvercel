"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import MovieCard from "@/components/MovieCard";
import { ACTIVE_SERVERS, getServerEmbedUrl } from "@/config/servers";
import { getTmdbLogoUrl, isAnimeContent } from "@/config/tmdb";

export default function WatchClient({ details, id, type, initialSeason, initialEpisode }) {
  const router = useRouter();
  const [currentSeason, setCurrentSeason] = useState(initialSeason);
  const [currentEpisode, setCurrentEpisode] = useState(initialEpisode);
  const [currentServer, setCurrentServer] = useState(ACTIVE_SERVERS[0]?.id ?? 1);
  const [episodes, setEpisodes] = useState([]);
  const [episodesLoading, setEpisodesLoading] = useState(false);
  const [serverStatuses, setServerStatuses] = useState({});
  const [autoplayNext, setAutoplayNext] = useState(true);
  const [watchedEpisodes, setWatchedEpisodes] = useState({});
  const [theaterMode, setTheaterMode] = useState(false);
  const [inWatchlist, setInWatchlist] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [seasonMenuOpen, setSeasonMenuOpen] = useState(false);
  const [animeAudio, setAnimeAudio] = useState("sub");
  const [animeIds, setAnimeIds] = useState(null);
  const playerWrapperRef = useRef(null);
  const userSelectedServerRef = useRef(false);
  const seasonDropdownRef = useRef(null);

  const isAnime = isAnimeContent(details);

  const title = details.title || details.name || "Unknown";
  const backdropPath = details.backdrop_path
    ? `https://image.tmdb.org/t/p/original${details.backdrop_path}`
    : "";
  const releaseDate = details.release_date || details.first_air_date || "";
  const year = releaseDate ? releaseDate.slice(0, 4) : "";
  const rating =
    details.vote_average && details.vote_average > 0
      ? (Math.round(details.vote_average * 10) / 10).toFixed(1)
      : null;

  const seasons = [];
  if (type === "tv" && details.seasons) {
    details.seasons.forEach((s) => {
      if (s.season_number > 0) {
        seasons.push({
          season_number: s.season_number,
          episode_count: s.episode_count,
          air_date: s.air_date || "",
          name: s.name,
        });
      }
    });
  }

  useEffect(() => {
    const a = localStorage.getItem("autoplayNext");
    if (a !== null) setAutoplayNext(JSON.parse(a));
    const savedAudio = localStorage.getItem("animeAudio");
    if (savedAudio === "sub" || savedAudio === "dub") {
      setAnimeAudio(savedAudio);
    }
    setWatchedEpisodes(JSON.parse(localStorage.getItem("watchedEpisodes")) || {});
    const wl = JSON.parse(localStorage.getItem("watchlist")) || [];
    setInWatchlist(wl.some((item) => item.id === id && item.type === type));
  }, [id, type]);

  useEffect(() => {
    if (!isAnime) {
      setAnimeIds(null);
      return;
    }
    const seasonEntry = seasons.find((s) => s.season_number === currentSeason);
    const seasonYear =
      (seasonEntry?.air_date && seasonEntry.air_date.slice(0, 4)) || year || "";
    const originalTitle = details.original_title || details.original_name || "";
    const params = new URLSearchParams({
      title,
      type,
      season: String(currentSeason),
    });
    if (originalTitle) params.set("originalTitle", originalTitle);
    if (seasonYear) params.set("year", seasonYear);
    if (seasonEntry?.episode_count) {
      params.set("episodes", String(seasonEntry.episode_count));
    }

    let cancelled = false;
    fetch(`/api/anime_ids?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data) setAnimeIds(data);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [isAnime, id, type, title, details.original_title, details.original_name, currentSeason, year]);

  useEffect(() => {
    if (type !== "tv") return;
    const wl = JSON.parse(localStorage.getItem("watchedEpisodes")) || {};
    const cur = wl[id] || [];
    if (!cur.includes(currentEpisode)) {
      const updated = [...cur, currentEpisode];
      const next = { ...wl, [id]: updated };
      setWatchedEpisodes(next);
      localStorage.setItem("watchedEpisodes", JSON.stringify(next));
    }
  }, [currentEpisode, id, type]);

  useEffect(() => {
    if (type !== "tv") return;
    setEpisodesLoading(true);
    fetch(`/api/season?id=${id}&season=${currentSeason}`)
      .then((r) => r.json())
      .then((d) => setEpisodes(d.episodes || []))
      .catch(() => setEpisodes([]))
      .finally(() => setEpisodesLoading(false));
  }, [id, type, currentSeason]);

  useEffect(() => {
    fetch("/api/check_servers")
      .then((r) => r.json())
      .then((d) => {
        setServerStatuses(d);
        if (userSelectedServerRef.current) return;
        const defaultId = ACTIVE_SERVERS[0]?.id ?? 1;
        if (d[defaultId]?.online) return;
        const firstOnline = ACTIVE_SERVERS.find((srv) => d[srv.id]?.online);
        if (firstOnline) setCurrentServer(firstOnline.id);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!seasonMenuOpen) return;
    const handleClickOutside = (e) => {
      if (seasonDropdownRef.current && !seasonDropdownRef.current.contains(e.target)) {
        setSeasonMenuOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === "Escape") setSeasonMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEsc);
    const activeOpt = seasonDropdownRef.current?.querySelector(".wp-season-option.active");
    if (activeOpt) activeOpt.scrollIntoView({ block: "nearest" });
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [seasonMenuOpen]);

  useEffect(() => {
    const logoUrl = getTmdbLogoUrl(details.images, "w500");
    const item = {
      id,
      type,
      title,
      logoUrl,
      poster: details.poster_path
        ? `https://image.tmdb.org/t/p/w342${details.poster_path}`
        : "",
      backdrop: details.backdrop_path
        ? `https://image.tmdb.org/t/p/w780${details.backdrop_path}`
        : "",
      season: currentSeason,
      episode: currentEpisode,
      timestamp: Date.now(),
    };
    let list = JSON.parse(localStorage.getItem("continueWatching")) || [];
    list = list.filter((i) => !(i.id === id && i.type === type));
    list.unshift(item);
    if (list.length > 20) list = list.slice(0, 20);
    localStorage.setItem("continueWatching", JSON.stringify(list));
  }, [id, type, title, details.poster_path, details.backdrop_path, currentSeason, currentEpisode]);

  const toggleWatchlist = () => {
    let wl = JSON.parse(localStorage.getItem("watchlist")) || [];
    const idx = wl.findIndex((item) => item.id === id && item.type === type);
    if (idx > -1) {
      wl.splice(idx, 1);
      setInWatchlist(false);
    } else {
      wl.push({
        id,
        type,
        title,
        poster: details.poster_path
          ? `https://image.tmdb.org/t/p/w500${details.poster_path}`
          : "",
      });
      setInWatchlist(true);
    }
    localStorage.setItem("watchlist", JSON.stringify(wl));
  };

  const currentSeasonObj = seasons.find((s) => s.season_number === currentSeason);
  const maxEpisodes = currentSeasonObj ? currentSeasonObj.episode_count : 1;
  const nextSeasonExists = seasons.some((s) => s.season_number === currentSeason + 1);
  const nextDisabled = currentEpisode === maxEpisodes && !nextSeasonExists;
  const prevDisabled = currentEpisode === 1 && currentSeason === 1;

  const playNext = () => {
    if (currentEpisode < maxEpisodes) setCurrentEpisode(currentEpisode + 1);
    else if (nextSeasonExists) {
      setCurrentSeason(currentSeason + 1);
      setCurrentEpisode(1);
    }
  };
  const playPrevious = () => {
    if (currentEpisode > 1) setCurrentEpisode(currentEpisode - 1);
    else if (currentSeason > 1) {
      const prev = currentSeason - 1;
      const prevObj = seasons.find((s) => s.season_number === prev);
      setCurrentSeason(prev);
      setCurrentEpisode(prevObj ? prevObj.episode_count : 1);
    }
  };

  const handleAnimeAudioSwitch = (nextMode) => {
    setAnimeAudio(nextMode);
    try {
      localStorage.setItem("animeAudio", nextMode);
    } catch {
      // Ignore storage errors
    }
    const currentSrvObj = ACTIVE_SERVERS.find((s) => s.id === currentServer);
    if (!currentSrvObj?.supportsAnimeAudio) {
      const animeServer =
        ACTIVE_SERVERS.find(
          (s) => s.supportsAnimeAudio && serverStatuses[s.id]?.online !== false
        ) || ACTIVE_SERVERS.find((s) => s.supportsAnimeAudio);
      if (animeServer) {
        userSelectedServerRef.current = true;
        setCurrentServer(animeServer.id);
      }
    }
  };

  const currentEmbedUrl = getServerEmbedUrl(
    currentServer,
    id,
    type,
    currentSeason,
    currentEpisode,
    isAnime
      ? {
          isAnime: true,
          audio: animeAudio,
          malId: animeIds?.malId || null,
          anilistId: animeIds?.anilistId || null,
          episodes: animeIds?.episodes || null,
        }
      : null
  );
  const currentEpObj = episodes.find((e) => e.episode_number === currentEpisode);
  const recs = (details.recommendations?.results || [])
    .filter((r) => r.poster_path || r.backdrop_path)
    .slice(0, 12);
  const showSidePanel = type === "tv" && !theaterMode;

  return (
    <div className="wp-page">
      {/* Ambient cinema glow */}
      {backdropPath && (
        <div
          className="wp-ambient-bg"
          style={{ backgroundImage: `url('${backdropPath}')` }}
          aria-hidden="true"
        />
      )}
      <div className="wp-ambient-scrim" aria-hidden="true" />

      <div className="container wp-container">
        {/* Header Bar */}
        <div className="wp-header">
          <div className="wp-header-left">
            <button
              type="button"
              className="wp-circle-btn"
              onClick={() => router.back()}
              aria-label="Go back"
            >
              <ion-icon name="chevron-back-outline"></ion-icon>
            </button>
            <div className="wp-title-group">
              <div className="wp-title-row">
                <h1 className="wp-title">{title}</h1>
                {rating && (
                  <span className="wp-rating-pill">
                    <ion-icon name="star"></ion-icon> {rating}
                  </span>
                )}
              </div>
              <div className="wp-sub">
                {type === "tv" ? (
                  <>
                    <span>Season {currentSeason}</span>
                    <span>&middot;</span>
                    <span>Episode {currentEpisode}</span>
                    {currentEpObj?.name && (
                      <>
                        <span>&middot;</span>
                        <span className="wp-ep-name-sub">{currentEpObj.name}</span>
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <span>Movie</span>
                    {year && (
                      <>
                        <span>&middot;</span>
                        <span>{year}</span>
                      </>
                    )}
                    {details.runtime > 0 && (
                      <>
                        <span>&middot;</span>
                        <span>{details.runtime} min</span>
                      </>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="wp-header-actions">
            {type === "tv" && (
              <>
                <button
                  type="button"
                  className="wp-action-pill icon-only"
                  onClick={playPrevious}
                  disabled={prevDisabled}
                  title="Previous episode"
                  aria-label="Previous episode"
                >
                  <ion-icon name="play-skip-back-outline"></ion-icon>
                </button>
                <button
                  type="button"
                  className="wp-action-pill"
                  onClick={playNext}
                  disabled={nextDisabled}
                >
                  <span>Next Ep</span>
                  <ion-icon name="play-skip-forward-outline"></ion-icon>
                </button>
                <button
                  type="button"
                  className={`wp-action-pill ${theaterMode ? "active" : ""}`}
                  onClick={() => setTheaterMode((t) => !t)}
                  title="Toggle Theater Mode"
                >
                  <ion-icon name={theaterMode ? "albums-outline" : "expand-outline"}></ion-icon>
                  <span className="hide-sm">{theaterMode ? "Episodes" : "Theater"}</span>
                </button>
              </>
            )}

            <button
              type="button"
              className={`wp-action-pill ${inWatchlist ? "active" : ""}`}
              onClick={toggleWatchlist}
              title={inWatchlist ? "In Watchlist" : "Add to Watchlist"}
            >
              <ion-icon name={inWatchlist ? "bookmark" : "bookmark-outline"}></ion-icon>
              <span className="hide-sm">{inWatchlist ? "Saved" : "Watchlist"}</span>
            </button>

            <Link
              href={`/details?id=${id}&type=${type}`}
              className="wp-action-pill"
              title="View Details"
            >
              <ion-icon name="information-circle-outline"></ion-icon>
              <span className="hide-sm">Details</span>
            </Link>
          </div>
        </div>

        {/* Theater Stage: Video Player (+ Side Episode Panel for TV) */}
        <div className={`wp-theater ${showSidePanel ? "with-sidebar" : "cinema-wide"}`}>
          <div className="wp-player-col">
            <div
              className="wp-player-wrap"
              ref={playerWrapperRef}
              onWheel={(e) => window.scrollBy({ top: e.deltaY, behavior: "auto" })}
            >
              <iframe
                key={`${currentServer}-${currentSeason}-${currentEpisode}-${animeAudio}-${animeIds?.malId || "na"}-${animeIds?.anilistId || "na"}-${reloadNonce}`}
                id="videoPlayer"
                src={currentEmbedUrl}
                allowFullScreen
                allow="autoplay; fullscreen *; picture-in-picture"
                className="wp-player-iframe"
              />
              <div className="wp-scroll-overlay" />
            </div>

            {/* Frosted Server & Playback Bar */}
            <div className="wp-control-strip">
              <div className="wp-server-group">
                <span className="wp-server-label">Servers</span>
                <div className="wp-server-pills">
                  {ACTIVE_SERVERS.map((srv) => {
                    const status = serverStatuses[srv.id];
                    const dotCls = status
                      ? status.online
                        ? "sdot online"
                        : "sdot offline"
                      : "sdot testing";
                    return (
                      <button
                        key={srv.id}
                        type="button"
                        className={`wp-server-chip ${currentServer === srv.id ? "active" : ""}`}
                        onClick={() => {
                          userSelectedServerRef.current = true;
                          setCurrentServer(srv.id);
                        }}
                      >
                        <span className={dotCls}></span>
                        <span>{srv.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="wp-strip-right">
                {isAnime && (
                  <div className="wp-audio-switch" role="group" aria-label="Anime audio">
                    <button
                      type="button"
                      className={`wp-audio-btn ${animeAudio === "sub" ? "active" : ""}`}
                      onClick={() => handleAnimeAudioSwitch("sub")}
                    >
                      Sub
                    </button>
                    <button
                      type="button"
                      className={`wp-audio-btn ${animeAudio === "dub" ? "active" : ""}`}
                      onClick={() => handleAnimeAudioSwitch("dub")}
                    >
                      Dub
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  className="wp-mini-btn"
                  onClick={() => setReloadNonce((n) => n + 1)}
                  title="Reload player"
                >
                  <ion-icon name="refresh-outline"></ion-icon>
                  <span>Reload</span>
                </button>
                {type === "tv" && (
                  <button
                    type="button"
                    className={`wp-mini-btn ${autoplayNext ? "active" : ""}`}
                    onClick={() => {
                      const v = !autoplayNext;
                      setAutoplayNext(v);
                      localStorage.setItem("autoplayNext", JSON.stringify(v));
                    }}
                    title="Auto-next episode"
                  >
                    <ion-icon name="play-forward-outline"></ion-icon>
                    <span>Auto</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* TV Episodes Sidebar */}
          {showSidePanel && (
            <aside className="wp-ep-sidebar" aria-label="Episodes">
              <div className="wp-ep-sidebar-head">
                <div>
                  <div className="wp-ep-sidebar-title">Episodes</div>
                  <div className="wp-ep-sidebar-count">
                    {episodes.length || maxEpisodes} episodes
                  </div>
                </div>

                {seasons.length > 0 && (
                  <div className="wp-season-dropdown" ref={seasonDropdownRef}>
                    <button
                      type="button"
                      className={`wp-season-trigger ${seasonMenuOpen ? "open" : ""}`}
                      onClick={() => setSeasonMenuOpen((o) => !o)}
                      aria-haspopup="listbox"
                      aria-expanded={seasonMenuOpen}
                      aria-label="Select season"
                    >
                      <span>Season {currentSeason}</span>
                      <ion-icon name="chevron-down-outline"></ion-icon>
                    </button>

                    {seasonMenuOpen && (
                      <div className="wp-season-menu" role="listbox" aria-label="Seasons">
                        {seasons.map((s) => {
                          const isSelected = s.season_number === currentSeason;
                          return (
                            <button
                              key={s.season_number}
                              type="button"
                              role="option"
                              aria-selected={isSelected}
                              className={`wp-season-option ${isSelected ? "active" : ""}`}
                              onClick={() => {
                                setCurrentSeason(s.season_number);
                                setCurrentEpisode(1);
                                setSeasonMenuOpen(false);
                              }}
                            >
                              <span className="wp-season-opt-left">
                                {isSelected && <span className="wp-season-opt-dot" />}
                                <span>Season {s.season_number}</span>
                              </span>
                              <span className="wp-season-opt-eps">
                                {s.episode_count} eps
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="wp-ep-list">
                {episodesLoading ? (
                  <div className="wp-ep-loading">
                    <ion-icon name="sync-outline" className="spin"></ion-icon>
                    <span>Loading episodes...</span>
                  </div>
                ) : episodes.length > 0 ? (
                  episodes.map((ep) => {
                    const epNum = ep.episode_number;
                    const isWatching = epNum === currentEpisode;
                    const isWatched = (watchedEpisodes[id] || []).includes(epNum);
                    const still = ep.still_path
                      ? `https://image.tmdb.org/t/p/w300${ep.still_path}`
                      : backdropPath;

                    return (
                      <button
                        key={ep.id || epNum}
                        type="button"
                        className={`wp-ep-item ${isWatching ? "watching" : ""}`}
                        onClick={() => setCurrentEpisode(epNum)}
                      >
                        <div className="wp-ep-item-thumb">
                          {still && <img src={still} alt={ep.name} loading="lazy" />}
                          <span className="wp-ep-num-badge">E{epNum}</span>
                        </div>
                        <div className="wp-ep-item-info">
                          <div className="wp-ep-item-title">
                            {ep.name || `Episode ${epNum}`}
                          </div>
                          <div className="wp-ep-item-meta">
                            {isWatching ? (
                              <span className="wp-now-playing-tag">Playing</span>
                            ) : isWatched ? (
                              <span>Watched</span>
                            ) : (
                              <span>Episode {epNum}</span>
                            )}
                            {ep.runtime ? <span> &middot; {ep.runtime}m</span> : null}
                          </div>
                        </div>
                      </button>
                    );
                  })
                ) : (
                  Array.from({ length: maxEpisodes || 1 }).map((_, idx) => {
                    const epNum = idx + 1;
                    const isWatching = epNum === currentEpisode;
                    return (
                      <button
                        key={epNum}
                        type="button"
                        className={`wp-ep-item ${isWatching ? "watching" : ""}`}
                        onClick={() => setCurrentEpisode(epNum)}
                      >
                        <div className="wp-ep-item-thumb">
                          {backdropPath && (
                            <img src={backdropPath} alt={`Episode ${epNum}`} loading="lazy" />
                          )}
                          <span className="wp-ep-num-badge">E{epNum}</span>
                        </div>
                        <div className="wp-ep-item-info">
                          <div className="wp-ep-item-title">Episode {epNum}</div>
                          <div className="wp-ep-item-meta">
                            {isWatching ? (
                              <span className="wp-now-playing-tag">Playing</span>
                            ) : (
                              <span>Season {currentSeason}</span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </aside>
          )}
        </div>

        {/* Now Playing Info Card */}
        {(currentEpObj?.overview || details.overview) && (
          <div className="wp-info-card">
            <div className="wp-info-main">
              <div className="wp-info-label">
                {type === "tv" && currentEpObj?.name
                  ? `S${currentSeason} E${currentEpisode} · ${currentEpObj.name}`
                  : `About ${title}`}
              </div>
              <p className="wp-info-desc">
                {(type === "tv" && currentEpObj?.overview) || details.overview}
              </p>
            </div>
            {details.genres?.length > 0 && (
              <div className="wp-info-genres">
                {details.genres.slice(0, 4).map((g) => (
                  <Link
                    key={g.id}
                    href={`/${type === "tv" ? "tv" : "movies"}?genre=${g.id}`}
                    className="wp-info-genre-pill"
                  >
                    {g.name}
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {/* More Like This (Poster Cards) */}
        {recs.length > 0 && (
          <section className="wp-recs-section">
            <div className="section-heading" style={{ marginBottom: "6px" }}>
              <h2 className="section-title">More Like This</h2>
              <p className="section-subtitle">Titles you might also enjoy</p>
            </div>
            <div className="movie-grid">
              {recs.map((item, idx) => (
                <MovieCard key={`wp-rec-${item.id}-${idx}`} item={item} />
              ))}
            </div>
          </section>
        )}
      </div>

      <style jsx global>{`
        .wp-page {
          position: relative;
          min-height: 100vh;
          background: #0a0a0c;
          padding-top: calc(var(--header-height) + 18px);
          padding-bottom: 56px;
          overflow-x: hidden;
        }
        .wp-ambient-bg {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 480px;
          background-size: cover;
          background-position: center 20%;
          filter: blur(80px) saturate(85%);
          opacity: 0.14;
          transform: scale(1.08);
          -webkit-mask-image: linear-gradient(to bottom, rgba(0, 0, 0, 1) 0%, transparent 100%);
          mask-image: linear-gradient(to bottom, rgba(0, 0, 0, 1) 0%, transparent 100%);
          pointer-events: none;
        }
        .wp-ambient-scrim {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 520px;
          background: linear-gradient(
            to bottom,
            rgba(10, 10, 12, 0.6) 0%,
            rgba(10, 10, 12, 0.88) 65%,
            #0a0a0c 100%
          );
          pointer-events: none;
        }
        .wp-container {
          position: relative;
          z-index: 2;
        }

        /* Header Bar */
        .wp-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 14px;
          margin-bottom: 16px;
        }
        .wp-header-left {
          display: flex;
          align-items: center;
          gap: 14px;
          min-width: 0;
          flex: 1;
        }
        .wp-circle-btn {
          width: 38px;
          height: 38px;
          border-radius: 50%;
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(255, 255, 255, 0.1);
          backdrop-filter: blur(10px);
          color: #ffffff;
          font-size: 1.15rem;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          cursor: pointer;
          transition: background 0.16s ease, border-color 0.16s ease;
        }
        .wp-circle-btn:hover {
          background: rgba(255, 255, 255, 0.14);
          border-color: rgba(255, 255, 255, 0.22);
        }
        .wp-title-group {
          min-width: 0;
        }
        .wp-title-row {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
        }
        .wp-title {
          margin: 0;
          font-size: 1.25rem;
          font-weight: 800;
          color: #ffffff;
          line-height: 1.2;
        }
        .wp-rating-pill {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 2px 8px;
          border-radius: 99px;
          background: rgba(255, 255, 255, 0.08);
          border: 1px solid rgba(255, 255, 255, 0.1);
          font-size: 0.72rem;
          font-weight: 700;
          color: #ffffff;
        }
        .wp-rating-pill ion-icon {
          color: #ffb12a;
          font-size: 0.72rem;
        }
        .wp-sub {
          display: flex;
          align-items: center;
          gap: 6px;
          margin-top: 3px;
          font-size: 0.8rem;
          color: rgba(255, 255, 255, 0.58);
          flex-wrap: wrap;
        }
        .wp-ep-name-sub {
          color: rgba(255, 255, 255, 0.8);
          font-weight: 500;
        }
        .wp-header-actions {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
          flex-shrink: 0;
        }
        .wp-header-actions::-webkit-scrollbar,
        .wp-server-pills::-webkit-scrollbar {
          display: none;
        }
        .wp-action-pill {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          height: 36px;
          padding: 0 14px;
          border-radius: 99px;
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(255, 255, 255, 0.1);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          color: rgba(255, 255, 255, 0.85);
          font-family: inherit;
          font-size: 0.78rem;
          font-weight: 600;
          line-height: 1;
          white-space: nowrap;
          text-decoration: none;
          cursor: pointer;
          transition: all 0.16s ease;
        }
        .wp-action-pill.icon-only {
          width: 36px;
          padding: 0;
        }
        .wp-action-pill:hover:not(:disabled) {
          background: rgba(255, 255, 255, 0.13);
          border-color: rgba(255, 255, 255, 0.22);
          color: #ffffff;
        }
        .wp-action-pill.active {
          background: rgba(229, 9, 20, 0.18);
          border-color: rgba(229, 9, 20, 0.5);
          color: #ffffff;
        }
        .wp-action-pill:disabled {
          opacity: 0.35;
          cursor: not-allowed;
        }

        /* Theater Stage */
        .wp-theater {
          display: grid;
          gap: 18px;
          align-items: stretch;
        }
        .wp-theater.with-sidebar {
          grid-template-columns: minmax(0, 1fr) 355px;
        }
        .wp-theater.cinema-wide {
          grid-template-columns: minmax(0, 1fr);
          max-width: 1180px;
          margin: 0 auto;
        }
        .wp-player-col {
          display: flex;
          flex-direction: column;
          gap: 12px;
          min-width: 0;
        }
        .wp-player-wrap {
          width: 100%;
          aspect-ratio: 16 / 9;
          border-radius: 16px;
          overflow: hidden;
          background: #000000;
          position: relative;
          border: 1px solid rgba(255, 255, 255, 0.1);
          box-shadow: 0 28px 80px rgba(0, 0, 0, 0.8);
        }
        .wp-player-iframe {
          width: 100%;
          height: 100%;
          border: none;
          display: block;
        }
        .wp-scroll-overlay {
          position: absolute;
          inset: 0;
          z-index: 1;
          pointer-events: none;
        }

        /* Server & Control Strip */
        .wp-control-strip {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 10px;
          padding: 9px 12px;
          border-radius: 14px;
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.08);
          backdrop-filter: blur(14px);
          -webkit-backdrop-filter: blur(14px);
        }
        .wp-server-group {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
          min-width: 0;
          flex: 1;
        }
        .wp-server-label {
          font-size: 0.66rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          color: rgba(255, 255, 255, 0.45);
          flex-shrink: 0;
        }
        .wp-server-pills {
          display: flex;
          align-items: center;
          gap: 5px;
          flex-wrap: wrap;
        }
        .wp-server-chip {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 5px 10px;
          border-radius: 99px;
          border: 1px solid rgba(255, 255, 255, 0.09);
          background: rgba(255, 255, 255, 0.04);
          color: rgba(255, 255, 255, 0.68);
          font-family: inherit;
          font-size: 0.72rem;
          font-weight: 600;
          white-space: nowrap;
          cursor: pointer;
          transition: all 0.16s ease;
        }
        .wp-server-chip:hover {
          background: rgba(255, 255, 255, 0.1);
          color: #ffffff;
        }
        .wp-server-chip.active {
          background: rgba(229, 9, 20, 0.18);
          border-color: rgba(229, 9, 20, 0.55);
          color: #ffffff;
        }
        .wp-page .sdot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #888;
          flex-shrink: 0;
        }
        .wp-page .sdot.online {
          background: #2ec4b6;
          box-shadow: 0 0 6px rgba(46, 196, 182, 0.65);
        }
        .wp-page .sdot.offline {
          background: #e50914;
        }
        .wp-page .sdot.testing {
          background: #f5c518;
          animation: wpBlink 1s infinite alternate;
        }
        @keyframes wpBlink {
          from { opacity: 0.4; }
          to { opacity: 1; }
        }
        .wp-strip-right {
          display: flex;
          align-items: center;
          gap: 6px;
          flex-shrink: 0;
          margin-left: auto;
        }
        .wp-audio-switch {
          display: inline-flex;
          align-items: center;
          padding: 2px;
          border-radius: 99px;
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.1);
          gap: 2px;
        }
        .wp-audio-btn {
          padding: 4px 10px;
          border-radius: 99px;
          border: none;
          background: transparent;
          color: rgba(255, 255, 255, 0.62);
          font-family: inherit;
          font-size: 0.71rem;
          font-weight: 700;
          letter-spacing: 0.02em;
          cursor: pointer;
          transition: background 0.15s ease, color 0.15s ease;
        }
        .wp-audio-btn:hover {
          color: #ffffff;
        }
        .wp-audio-btn.active {
          background: rgba(229, 9, 20, 0.24);
          color: #ffffff;
          box-shadow: inset 0 0 0 1px rgba(229, 9, 20, 0.55);
        }
        .wp-mini-btn {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 5px 10px;
          border-radius: 99px;
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.09);
          color: rgba(255, 255, 255, 0.74);
          font-family: inherit;
          font-size: 0.72rem;
          font-weight: 600;
          white-space: nowrap;
          cursor: pointer;
          transition: all 0.16s ease;
        }
        .wp-mini-btn:hover {
          background: rgba(255, 255, 255, 0.12);
          color: #ffffff;
        }
        .wp-mini-btn.active {
          background: rgba(229, 9, 20, 0.16);
          border-color: rgba(229, 9, 20, 0.45);
          color: #ff6b73;
        }

        /* TV Episodes Sidebar */
        .wp-ep-sidebar {
          position: relative;
          display: flex;
          flex-direction: column;
          border-radius: 16px;
          background: #131317;
          border: 1px solid rgba(255, 255, 255, 0.08);
          overflow: visible;
        }
        @media (min-width: 1081px) {
          .wp-ep-sidebar {
            height: 0;
            min-height: 100%;
          }
        }
        .wp-ep-sidebar-head {
          position: relative;
          z-index: 20;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 14px 16px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.07);
          flex-shrink: 0;
        }
        .wp-ep-sidebar-title {
          font-size: 0.96rem;
          font-weight: 700;
          color: #ffffff;
        }
        .wp-ep-sidebar-count {
          font-size: 0.72rem;
          color: rgba(255, 255, 255, 0.45);
          margin-top: 1px;
        }

        /* Custom Frosted Season Dropdown */
        .wp-season-dropdown {
          position: relative;
          flex-shrink: 0;
        }
        .wp-season-trigger {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          height: 34px;
          padding: 0 12px 0 13px;
          border-radius: 99px;
          background: rgba(255, 255, 255, 0.07);
          border: 1px solid rgba(255, 255, 255, 0.12);
          color: #ffffff;
          font-family: inherit;
          font-size: 0.78rem;
          font-weight: 600;
          cursor: pointer;
          transition: background 0.16s ease, border-color 0.16s ease;
        }
        .wp-season-trigger:hover,
        .wp-season-trigger.open {
          background: rgba(255, 255, 255, 0.13);
          border-color: rgba(255, 255, 255, 0.24);
        }
        .wp-season-trigger ion-icon {
          font-size: 0.78rem;
          color: rgba(255, 255, 255, 0.65);
          transition: transform 0.18s ease;
        }
        .wp-season-trigger.open ion-icon {
          transform: rotate(180deg);
        }
        .wp-season-menu {
          position: absolute;
          top: calc(100% + 8px);
          right: 0;
          min-width: 196px;
          max-height: 290px;
          overflow-y: auto;
          padding: 6px;
          border-radius: 14px;
          background: rgba(16, 16, 20, 0.96);
          border: 1px solid rgba(255, 255, 255, 0.12);
          backdrop-filter: blur(22px);
          -webkit-backdrop-filter: blur(22px);
          box-shadow: 0 22px 50px rgba(0, 0, 0, 0.78);
          display: flex;
          flex-direction: column;
          gap: 2px;
          z-index: 50;
          scrollbar-width: thin;
          scrollbar-color: rgba(255, 255, 255, 0.16) transparent;
        }
        .wp-season-menu::-webkit-scrollbar {
          width: 4px;
        }
        .wp-season-menu::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.16);
          border-radius: 99px;
        }
        .wp-season-option {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          width: 100%;
          padding: 8px 10px;
          border-radius: 9px;
          border: 1px solid transparent;
          background: transparent;
          color: rgba(255, 255, 255, 0.78);
          font-family: inherit;
          font-size: 0.78rem;
          font-weight: 500;
          text-align: left;
          cursor: pointer;
          transition: background 0.14s ease, color 0.14s ease;
        }
        .wp-season-option:hover {
          background: rgba(255, 255, 255, 0.08);
          color: #ffffff;
        }
        .wp-season-option.active {
          background: rgba(229, 9, 20, 0.16);
          border-color: rgba(229, 9, 20, 0.35);
          color: #ffffff;
          font-weight: 700;
        }
        .wp-season-opt-left {
          display: inline-flex;
          align-items: center;
          gap: 7px;
        }
        .wp-season-opt-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #e50914;
          flex-shrink: 0;
        }
        .wp-season-opt-eps {
          font-size: 0.7rem;
          color: rgba(255, 255, 255, 0.42);
          font-weight: 500;
        }
        .wp-season-option.active .wp-season-opt-eps {
          color: rgba(255, 255, 255, 0.68);
        }

        .wp-ep-list {
          flex: 1;
          min-height: 0;
          overflow-y: auto;
          padding: 8px;
          border-radius: 0 0 16px 16px;
          display: flex;
          flex-direction: column;
          gap: 4px;
          scrollbar-width: thin;
          scrollbar-color: rgba(255, 255, 255, 0.12) transparent;
        }
        .wp-ep-list::-webkit-scrollbar {
          width: 4px;
        }
        .wp-ep-list::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.12);
          border-radius: 99px;
        }
        .wp-ep-loading {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 48px 16px;
          color: rgba(255, 255, 255, 0.5);
          font-size: 0.82rem;
        }
        .wp-ep-item {
          display: flex;
          align-items: center;
          gap: 11px;
          width: 100%;
          padding: 8px;
          border-radius: 10px;
          border: 1px solid transparent;
          background: transparent;
          text-align: left;
          transition: background 0.15s ease, border-color 0.15s ease;
        }
        .wp-ep-item:hover {
          background: rgba(255, 255, 255, 0.06);
        }
        .wp-ep-item.watching {
          background: rgba(229, 9, 20, 0.12);
          border-color: rgba(229, 9, 20, 0.35);
        }
        .wp-ep-item-thumb {
          position: relative;
          flex: 0 0 104px;
          aspect-ratio: 16 / 9;
          border-radius: 7px;
          overflow: hidden;
          background: #17171b;
        }
        .wp-ep-item-thumb img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
        }
        .wp-ep-num-badge {
          position: absolute;
          left: 5px;
          bottom: 5px;
          padding: 1px 6px;
          border-radius: 4px;
          background: rgba(0, 0, 0, 0.78);
          color: #ffffff;
          font-size: 0.65rem;
          font-weight: 700;
        }
        .wp-ep-item-info {
          flex: 1;
          min-width: 0;
        }
        .wp-ep-item-title {
          font-size: 0.82rem;
          font-weight: 600;
          color: #ffffff;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          margin-bottom: 3px;
        }
        .wp-ep-item-meta {
          font-size: 0.71rem;
          color: rgba(255, 255, 255, 0.48);
        }
        .wp-now-playing-tag {
          color: #ff5b64;
          font-weight: 700;
        }

        /* Now Playing Synopsis Card */
        .wp-info-card {
          margin-top: 22px;
          padding: 18px 20px;
          border-radius: 14px;
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.07);
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 20px;
          flex-wrap: wrap;
        }
        .wp-info-main {
          flex: 1;
          min-width: 240px;
        }
        .wp-info-label {
          font-size: 0.85rem;
          font-weight: 700;
          color: #ffffff;
          margin-bottom: 6px;
        }
        .wp-info-desc {
          margin: 0;
          font-size: 0.84rem;
          line-height: 1.6;
          color: rgba(255, 255, 255, 0.65);
          max-width: 780px;
        }
        .wp-info-genres {
          display: flex;
          align-items: center;
          gap: 6px;
          flex-wrap: wrap;
        }
        .wp-info-genre-pill {
          padding: 5px 12px;
          border-radius: 99px;
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(255, 255, 255, 0.09);
          font-size: 0.74rem;
          font-weight: 600;
          color: rgba(255, 255, 255, 0.8);
          text-decoration: none;
          transition: background 0.15s ease, color 0.15s ease;
        }
        .wp-info-genre-pill:hover {
          background: rgba(255, 255, 255, 0.14);
          color: #ffffff;
        }

        .wp-recs-section {
          margin-top: 34px;
        }

        @media (max-width: 1080px) {
          .wp-theater.with-sidebar {
            grid-template-columns: 1fr;
          }
          .wp-ep-sidebar {
            max-height: 400px;
          }
        }
        @media (max-width: 768px) {
          .wp-page {
            padding-top: calc(var(--header-height) + 12px);
            padding-bottom: 40px;
          }
          .wp-ambient-bg {
            height: 300px;
          }
          .wp-ambient-scrim {
            height: 340px;
          }
          .wp-header {
            flex-direction: column;
            align-items: stretch;
            gap: 10px;
            margin-bottom: 12px;
          }
          .wp-header-left {
            gap: 10px;
          }
          .wp-circle-btn {
            width: 34px;
            height: 34px;
            font-size: 1rem;
          }
          .wp-title {
            font-size: 1.08rem;
          }
          .wp-sub {
            font-size: 0.74rem;
          }
          .wp-header-actions {
            width: 100%;
            flex-wrap: nowrap;
            overflow-x: auto;
            scrollbar-width: none;
            -webkit-overflow-scrolling: touch;
            gap: 6px;
            padding-bottom: 2px;
          }
          .wp-action-pill {
            height: 34px;
            padding: 0 12px;
            font-size: 0.74rem;
            flex-shrink: 0;
          }
          .wp-action-pill.icon-only {
            width: 34px;
          }
          .wp-control-strip {
            flex-direction: row;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            gap: 8px 10px;
            padding: 10px 12px;
            border-radius: 12px;
          }
          .wp-server-group {
            display: contents;
          }
          .wp-server-label {
            order: 1;
          }
          .wp-strip-right {
            order: 2;
            width: auto;
            margin-left: auto;
            gap: 6px;
            flex-wrap: wrap;
            justify-content: flex-end;
          }
          .wp-mini-btn {
            flex: 0 0 auto;
            padding: 5px 11px;
            min-height: 30px;
          }
          .wp-server-pills {
            order: 3;
            flex: 0 0 100%;
            width: 100%;
            flex-wrap: nowrap;
            overflow-x: auto;
            scrollbar-width: none;
            -webkit-overflow-scrolling: touch;
            padding: 2px 0 1px;
          }
          .wp-info-card {
            margin-top: 16px;
            padding: 14px;
            gap: 12px;
          }
          .wp-info-main {
            min-width: 0;
            width: 100%;
          }
        }
        @media (max-width: 600px) {
          .wp-container {
            padding-left: 12px;
            padding-right: 12px;
          }
          .wp-theater {
            gap: 14px;
          }
          .wp-player-col {
            gap: 10px;
          }
          .wp-player-wrap {
            border-radius: 10px;
          }
          .wp-ep-sidebar {
            max-height: 370px;
            border-radius: 14px;
          }
          .wp-ep-sidebar-head {
            padding: 12px 14px;
          }
          .wp-season-menu {
            min-width: 176px;
            max-height: 240px;
          }
          .wp-ep-item {
            gap: 10px;
            padding: 7px;
          }
          .wp-ep-item-thumb {
            flex: 0 0 90px;
          }
          .wp-ep-item-title {
            font-size: 0.79rem;
          }
          .wp-ep-item-meta {
            font-size: 0.68rem;
          }
          .wp-recs-section {
            margin-top: 26px;
          }
        }
        @media (max-width: 400px) {
          .wp-page .hide-sm {
            display: none;
          }
          .wp-action-pill {
            padding: 0 10px;
          }
        }
      `}</style>
    </div>
  );
}
