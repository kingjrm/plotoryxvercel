"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import CastModal from "@/components/CastModal";
import MovieCard from "@/components/MovieCard";
import { formatReleaseDate, getTmdbLogoUrl, isComingSoon } from "@/config/tmdb";

const VIDEO_TYPE_PRIORITY = {
  Trailer: 0,
  Teaser: 1,
  Clip: 2,
  Featurette: 3,
  "Behind the Scenes": 4,
};

const KEY_CREW_JOBS = new Set([
  "Director",
  "Writer",
  "Screenplay",
  "Story",
  "Creator",
  "Producer",
  "Executive Producer",
  "Original Music Composer",
  "Director of Photography",
]);

function formatCurrency(amount) {
  if (!amount || amount <= 0) return null;
  if (amount >= 1_000_000_000) return `$${(amount / 1_000_000_000).toFixed(2)}B`;
  if (amount >= 1_000_000) return `$${Math.round(amount / 1_000_000)}M`;
  return `$${amount.toLocaleString("en-US")}`;
}

function formatRuntime(minutes) {
  if (!minutes || minutes <= 0) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function formatLanguage(code) {
  if (!code) return null;
  try {
    const names = new Intl.DisplayNames(["en"], { type: "language" });
    return names.of(code) || code.toUpperCase();
  } catch {
    return code.toUpperCase();
  }
}

export default function DetailsClient({ details, id, type }) {
  const router = useRouter();

  const [inWatchlist, setInWatchlist] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [isMuted, setIsMuted] = useState(true);
  const [castModalOpen, setCastModalOpen] = useState(false);
  const [selectedActorId, setSelectedActorId] = useState(null);

  // New interactive tabs & lightboxes
  const [peopleTab, setPeopleTab] = useState("cast"); // "cast" | "crew"
  const [photoTab, setPhotoTab] = useState("stills"); // "stills" | "posters"
  const [activeVideo, setActiveVideo] = useState(null); // { key, name }
  const [lightboxIndex, setLightboxIndex] = useState(null);

  const iframeRef = useRef(null);

  const title = details.title || details.name || "Unknown";
  const logoUrl = getTmdbLogoUrl(details.images, "w500");
  const releaseDate = details.release_date || details.first_air_date || "";
  const formattedRelease = formatReleaseDate(releaseDate);
  const year = releaseDate ? releaseDate.substring(0, 4) : "";
  const comingSoon = isComingSoon(details);

  const runtime =
    details.runtime || (details.episode_run_time && details.episode_run_time[0]);
  const numberOfSeasons = details.number_of_seasons;
  const numberOfEpisodes = details.number_of_episodes;
  const backdropPath = details.backdrop_path
    ? `https://image.tmdb.org/t/p/original${details.backdrop_path}`
    : "";
  const voteAverage =
    details.vote_average && details.vote_average > 0
      ? (Math.round(details.vote_average * 10) / 10).toFixed(1)
      : null;
  const contentRating =
    details.content_ratings?.results?.find((r) => r.iso_3166_1 === "US")?.rating ||
    details.release_dates?.results
      ?.find((r) => r.iso_3166_1 === "US")
      ?.release_dates?.find((d) => d.certification)?.certification ||
    null;

  // Trailers & extras (YouTube videos sorted by relevance)
  const videos = (details.videos?.results || [])
    .filter((v) => v.site === "YouTube" && v.key)
    .sort((a, b) => {
      const pa = VIDEO_TYPE_PRIORITY[a.type] ?? 9;
      const pb = VIDEO_TYPE_PRIORITY[b.type] ?? 9;
      return pa - pb;
    })
    .slice(0, 16);

  const primaryTrailer =
    videos.find((v) => v.type === "Trailer") ||
    videos.find((v) => v.type === "Teaser") ||
    videos[0] ||
    null;
  const trailerKey = primaryTrailer?.key || "";

  // TV Season 1 episodes
  const season1 = details.seasons?.find((s) => s.season_number === 1);
  const episodes = details.season_episodes || [];

  // Cast & deduplicated key crew
  const cast = (details.credits?.cast || []).slice(0, 24);
  const crewMap = new Map();
  (details.credits?.crew || []).forEach((member) => {
    if (!member?.id || !KEY_CREW_JOBS.has(member.job)) return;
    const existing = crewMap.get(member.id);
    if (existing) {
      if (!existing.jobs.includes(member.job)) existing.jobs.push(member.job);
    } else {
      crewMap.set(member.id, { ...member, jobs: [member.job] });
    }
  });
  const crew = Array.from(crewMap.values()).slice(0, 18);

  // Photos: Stills (backdrops) & Posters
  const stills = (details.images?.backdrops || []).slice(0, 18);
  const posters = (details.images?.posters || []).slice(0, 18);
  const activePhotos = photoTab === "stills" ? stills : posters;

  // More Like This: recommendations with fallback to similar
  const recSource =
    details.recommendations?.results?.length > 0
      ? details.recommendations.results
      : details.similar?.results || [];
  const moreLikeThis = recSource
    .filter((r) => r.backdrop_path || r.poster_path)
    .slice(0, 12);

  useEffect(() => {
    const wl = JSON.parse(localStorage.getItem("watchlist")) || [];
    setInWatchlist(wl.some((item) => item.id === id && item.type === type));
  }, [id, type]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        if (activeVideo) setActiveVideo(null);
        else if (lightboxIndex !== null) setLightboxIndex(null);
      } else if (lightboxIndex !== null && activePhotos.length > 0) {
        if (e.key === "ArrowRight") {
          setLightboxIndex((prev) => (prev + 1) % activePhotos.length);
        } else if (e.key === "ArrowLeft") {
          setLightboxIndex(
            (prev) => (prev - 1 + activePhotos.length) % activePhotos.length
          );
        }
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [activeVideo, lightboxIndex, activePhotos.length]);

  useEffect(() => {
    if (activeVideo || lightboxIndex !== null) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prev;
      };
    }
  }, [activeVideo, lightboxIndex]);

  const toggleWatchlist = () => {
    let wl = JSON.parse(localStorage.getItem("watchlist")) || [];
    const idx = wl.findIndex((item) => item.id === id && item.type === type);
    if (idx > -1) {
      wl.splice(idx, 1);
      setInWatchlist(false);
      showToast("Removed from Watchlist");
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
      showToast("Added to Watchlist");
    }
    localStorage.setItem("watchlist", JSON.stringify(wl));
  };

  const showToast = (msg) => {
    const toastId = Date.now();
    setToasts((prev) => [...prev, { id: toastId, message: msg }]);
    setTimeout(
      () => setToasts((prev) => prev.filter((t) => t.id !== toastId)),
      3100
    );
  };

  const toggleMute = () => {
    const newMuted = !isMuted;
    setIsMuted(newMuted);
    if (iframeRef.current) {
      const src = iframeRef.current.src;
      iframeRef.current.src =
        src.replace(/&mute=[01]/, "").replace(/\?mute=[01]/, "?") +
        `&mute=${newMuted ? 1 : 0}`;
    }
  };

  const openPersonModal = (personId) => {
    if (!personId) return;
    setSelectedActorId(personId);
    setCastModalOpen(true);
  };

  const videoSrc = trailerKey
    ? `https://www.youtube.com/embed/${trailerKey}?autoplay=1&mute=1&controls=0&loop=1&playlist=${trailerKey}&modestbranding=1&rel=0&showinfo=0`
    : null;

  const aboutRows = [
    {
      label: "Status",
      value: comingSoon
        ? `Coming Soon${details.status ? ` (${details.status})` : ""}`
        : details.status || "Released",
    },
    formattedRelease && { label: "Release Date", value: formattedRelease },
    runtime && { label: "Runtime", value: formatRuntime(runtime) },
    numberOfSeasons && {
      label: "Episodes",
      value: `${numberOfSeasons} Season${numberOfSeasons > 1 ? "s" : ""}${numberOfEpisodes ? ` · ${numberOfEpisodes} Episodes` : ""}`,
    },
    details.original_language && {
      label: "Language",
      value: formatLanguage(details.original_language),
    },
    type === "movie" && formatCurrency(details.budget)
      ? { label: "Budget", value: formatCurrency(details.budget) }
      : null,
    type === "movie" && formatCurrency(details.revenue)
      ? { label: "Box Office", value: formatCurrency(details.revenue) }
      : null,
    details.production_companies?.length > 0 && {
      label: "Production",
      value: details.production_companies
        .slice(0, 3)
        .map((c) => c.name)
        .join(", "),
    },
    details.production_countries?.length > 0 && {
      label: "Country",
      value: details.production_countries
        .slice(0, 3)
        .map((c) => c.name)
        .join(", "),
    },
  ].filter(Boolean);

  return (
    <>
      {/* ---- HERO: VIDEO BACKGROUND ---- */}
      <div className="details-video-hero">
        <button
          className="details-back-btn"
          onClick={() => router.back()}
          aria-label="Go back"
        >
          <ion-icon name="chevron-back-outline"></ion-icon>
        </button>

        <div className="details-video-bg">
          {videoSrc ? (
            <iframe
              ref={iframeRef}
              src={videoSrc}
              allow="autoplay; fullscreen"
              title="Background trailer"
            />
          ) : (
            backdropPath && (
              <div
                className="details-backdrop-fallback"
                style={{ backgroundImage: `url('${backdropPath}')` }}
              />
            )
          )}
          <div className="details-video-gradient" />
        </div>

        {videoSrc && (
          <div className="details-video-controls">
            <button
              className="details-vid-btn"
              onClick={toggleMute}
              title={isMuted ? "Unmute" : "Mute"}
            >
              <ion-icon
                name={isMuted ? "volume-mute-outline" : "volume-high-outline"}
              ></ion-icon>
            </button>
          </div>
        )}

        {/* Hero Content — bottom left */}
        <div className="details-hero-content">
          {comingSoon && (
            <div className="details-coming-soon-banner">
              <span className="details-cs-dot" />
              <span>
                Coming Soon{formattedRelease ? ` · Releases ${formattedRelease}` : ""}
              </span>
            </div>
          )}

          {logoUrl ? (
            <img src={logoUrl} alt={title} className="details-title-logo" />
          ) : (
            <h1 className="details-title-text">{title}</h1>
          )}

          <div className="details-meta-row">
            {voteAverage && (
              <span className="details-meta-rating">
                <ion-icon name="star"></ion-icon> {voteAverage}
              </span>
            )}
            {runtime && <span>{formatRuntime(runtime)}</span>}
            {numberOfSeasons && (
              <span>
                {numberOfSeasons} Season{numberOfSeasons > 1 ? "s" : ""}
              </span>
            )}
            {year && <span>{year}</span>}
            {contentRating && (
              <span className="details-badge">{contentRating}</span>
            )}
          </div>

          {details.genres?.length > 0 && (
            <div className="details-genre-row">
              {details.genres.map((g) => (
                <span key={g.id} className="details-genre-pill">
                  {g.name}
                </span>
              ))}
            </div>
          )}

          {details.overview && (
            <p className="details-overview">{details.overview}</p>
          )}

          <div className="details-action-row">
            {comingSoon ? (
              primaryTrailer ? (
                <button
                  type="button"
                  className="details-btn-play"
                  onClick={() =>
                    setActiveVideo({
                      key: primaryTrailer.key,
                      name: primaryTrailer.name || `${title} Trailer`,
                    })
                  }
                >
                  <ion-icon name="play" style={{ fontSize: "1.1rem" }}></ion-icon>
                  Watch Trailer
                </button>
              ) : (
                <span className="details-btn-coming-soon">
                  <ion-icon name="time-outline"></ion-icon>
                  Coming Soon
                </span>
              )
            ) : (
              <>
                <Link
                  href={`/watch?id=${id}&type=${type}`}
                  className="details-btn-play"
                >
                  <ion-icon name="play" style={{ fontSize: "1.1rem" }}></ion-icon>
                  Play
                </Link>
                {primaryTrailer && (
                  <button
                    type="button"
                    className="details-btn-list"
                    onClick={() =>
                      setActiveVideo({
                        key: primaryTrailer.key,
                        name: primaryTrailer.name || `${title} Trailer`,
                      })
                    }
                  >
                    <ion-icon name="videocam-outline"></ion-icon>
                    Trailer
                  </button>
                )}
              </>
            )}

            <button
              className={`details-btn-list ${inWatchlist ? "active" : ""}`}
              onClick={toggleWatchlist}
            >
              <ion-icon
                name={inWatchlist ? "checkmark-outline" : "add-outline"}
              ></ion-icon>
              {inWatchlist ? "In Watchlist" : "Add to Watchlist"}
            </button>
          </div>
        </div>
      </div>

      {/* ---- CONTENT BELOW HERO ---- */}
      <div className="details-section">
        <div className="details-section-inner">
          {/* Episodes Section (TV only) */}
          {type === "tv" && (season1 || episodes.length > 0) && (
            <section className="details-block">
              <div className="details-season-header">
                <div>
                  <div className="details-season-title">
                    {season1 ? season1.name || "Season 1" : "Season 1"}
                  </div>
                  {(season1?.episode_count || numberOfEpisodes) && (
                    <div className="details-season-sub">
                      {season1?.episode_count || numberOfEpisodes} episodes
                    </div>
                  )}
                </div>
              </div>

              <div className="details-episode-scroll">
                {episodes.length > 0
                  ? episodes.map((ep, i) => {
                      const epThumb = ep.still_path
                        ? `https://image.tmdb.org/t/p/w300${ep.still_path}`
                        : backdropPath;
                      const epRating =
                        ep.vote_average && ep.vote_average > 0
                          ? (Math.round(ep.vote_average * 10) / 10).toFixed(1)
                          : null;
                      return (
                        <Link
                          key={ep.id || i}
                          href={`/watch?id=${id}&type=${type}&season=1&episode=${ep.episode_number || i + 1}`}
                          className="details-ep-card"
                        >
                          <div className="details-ep-thumb">
                            {epThumb && (
                              <img src={epThumb} alt={ep.name} loading="lazy" />
                            )}
                            <div className="details-ep-thumb-overlay" />
                            <div className="details-ep-num-label">
                              Episode {ep.episode_number || i + 1}
                            </div>
                            <div className="details-ep-play-icon">
                              <ion-icon name="play-circle-outline"></ion-icon>
                            </div>
                          </div>
                          <div className="details-ep-body">
                            <div className="details-ep-title">
                              {ep.name || `Episode ${i + 1}`}
                            </div>
                            <div className="details-ep-desc">
                              {ep.overview || "No description available."}
                            </div>
                            <div className="details-ep-footer">
                              <span className="ep-duration">
                                <ion-icon name="play-outline"></ion-icon>
                                {ep.runtime ? `${ep.runtime}m` : "—"}
                              </span>
                              {epRating && (
                                <span className="ep-rating">
                                  <ion-icon name="star"></ion-icon> {epRating}
                                </span>
                              )}
                            </div>
                          </div>
                        </Link>
                      );
                    })
                  : Array.from({
                      length: Math.min(season1?.episode_count || 8, 10),
                    }).map((_, i) => (
                      <Link
                        key={i}
                        href={`/watch?id=${id}&type=${type}&season=1&episode=${i + 1}`}
                        className="details-ep-card"
                      >
                        <div
                          className="details-ep-thumb"
                          style={{
                            background: "#1a1a1a",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          {backdropPath && (
                            <img
                              src={backdropPath}
                              alt={`Episode ${i + 1}`}
                              loading="lazy"
                              style={{ opacity: 0.4 }}
                            />
                          )}
                          <div className="details-ep-thumb-overlay" />
                          <div className="details-ep-num-label">
                            Episode {i + 1}
                          </div>
                          <div className="details-ep-play-icon">
                            <ion-icon name="play-circle-outline"></ion-icon>
                          </div>
                        </div>
                        <div className="details-ep-body">
                          <div className="details-ep-title">
                            Episode {i + 1}
                          </div>
                          <div className="details-ep-desc">
                            Watch episode {i + 1} of {title}.
                          </div>
                          <div className="details-ep-footer">
                            <span className="ep-duration">
                              <ion-icon name="play-outline"></ion-icon> —
                            </span>
                          </div>
                        </div>
                      </Link>
                    ))}
              </div>
            </section>
          )}

          {/* 1. Trailers & Extras */}
          {videos.length > 0 && (
            <section className="details-block">
              <div className="details-section-heading">
                <div>
                  <h2>Trailers &amp; Extras</h2>
                  <p>{videos.length} video{videos.length > 1 ? "s" : ""} available</p>
                </div>
              </div>
              <div className="details-horizontal-scroll">
                {videos.map((v) => (
                  <button
                    key={v.id || v.key}
                    type="button"
                    className="details-video-card"
                    onClick={() =>
                      setActiveVideo({ key: v.key, name: v.name || v.type })
                    }
                  >
                    <div className="details-video-thumb">
                      <img
                        src={`https://img.youtube.com/vi/${v.key}/hqdefault.jpg`}
                        alt={v.name}
                        loading="lazy"
                      />
                      <div className="details-video-thumb-scrim" />
                      <span className="details-video-type-pill">{v.type}</span>
                      <span className="details-video-play-circle">
                        <ion-icon name="play"></ion-icon>
                      </span>
                    </div>
                    <div className="details-video-card-title">{v.name}</div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* 2. Cast & Crew */}
          {(cast.length > 0 || crew.length > 0) && (
            <section className="details-block">
              <div className="details-section-heading">
                <div>
                  <h2>Cast &amp; Crew</h2>
                  <p>Tap anyone to view their biography and filmography</p>
                </div>
                {cast.length > 0 && crew.length > 0 && (
                  <div className="details-pill-switch">
                    <button
                      type="button"
                      className={`details-pill-btn ${peopleTab === "cast" ? "active" : ""}`}
                      onClick={() => setPeopleTab("cast")}
                    >
                      Cast ({cast.length})
                    </button>
                    <button
                      type="button"
                      className={`details-pill-btn ${peopleTab === "crew" ? "active" : ""}`}
                      onClick={() => setPeopleTab("crew")}
                    >
                      Crew ({crew.length})
                    </button>
                  </div>
                )}
              </div>

              <div className="details-cast-scroll">
                {(peopleTab === "cast" && cast.length > 0 ? cast : crew).map(
                  (person, idx) => {
                    const img = person.profile_path
                      ? `https://image.tmdb.org/t/p/w185${person.profile_path}`
                      : null;
                    const subtitle =
                      peopleTab === "cast"
                        ? person.character
                        : person.jobs?.join(", ") || person.job;

                    return (
                      <button
                        key={`${peopleTab}-${person.id}-${idx}`}
                        type="button"
                        className="details-cast-card"
                        onClick={() => openPersonModal(person.id)}
                      >
                        {img ? (
                          <img
                            className="details-cast-img"
                            src={img}
                            alt={person.name}
                            loading="lazy"
                          />
                        ) : (
                          <div className="details-cast-img details-cast-fallback">
                            {person.name?.charAt(0) || "?"}
                          </div>
                        )}
                        <div className="details-cast-info">
                          <div className="details-cast-name">{person.name}</div>
                          <div className="details-cast-char">{subtitle}</div>
                        </div>
                      </button>
                    );
                  }
                )}
              </div>
            </section>
          )}

          {/* 3. Photos (Stills, Posters) */}
          {(stills.length > 0 || posters.length > 0) && (
            <section className="details-block">
              <div className="details-section-heading">
                <div>
                  <h2>Photos</h2>
                  <p>Production stills and official posters</p>
                </div>
                <div className="details-pill-switch">
                  {stills.length > 0 && (
                    <button
                      type="button"
                      className={`details-pill-btn ${photoTab === "stills" ? "active" : ""}`}
                      onClick={() => {
                        setPhotoTab("stills");
                        setLightboxIndex(null);
                      }}
                    >
                      Stills ({stills.length})
                    </button>
                  )}
                  {posters.length > 0 && (
                    <button
                      type="button"
                      className={`details-pill-btn ${photoTab === "posters" ? "active" : ""}`}
                      onClick={() => {
                        setPhotoTab("posters");
                        setLightboxIndex(null);
                      }}
                    >
                      Posters ({posters.length})
                    </button>
                  )}
                </div>
              </div>

              <div className="details-horizontal-scroll">
                {(photoTab === "stills" && stills.length > 0
                  ? stills
                  : posters
                ).map((photo, idx) => {
                  const isStill = photoTab === "stills" && stills.length > 0;
                  const src = `https://image.tmdb.org/t/p/${isStill ? "w780" : "w500"}${photo.file_path}`;
                  return (
                    <button
                      key={`${photo.file_path}-${idx}`}
                      type="button"
                      className={`details-photo-card ${isStill ? "still" : "poster"}`}
                      onClick={() => setLightboxIndex(idx)}
                      aria-label={`View ${isStill ? "still" : "poster"} ${idx + 1}`}
                    >
                      <img src={src} alt={`${title} photo ${idx + 1}`} loading="lazy" />
                      <div className="details-photo-zoom">
                        <ion-icon name="expand-outline"></ion-icon>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* 4. More Like This */}
          {moreLikeThis.length > 0 && (
            <section className="details-block">
              <div className="details-section-heading">
                <div>
                  <h2>More Like This</h2>
                  <p>Recommended titles in a similar mood</p>
                </div>
              </div>
              <div className="movie-grid" style={{ paddingTop: "6px" }}>
                {moreLikeThis.map((item, idx) => (
                  <MovieCard key={`rec-${item.id}-${idx}`} item={item} />
                ))}
              </div>
            </section>
          )}

          {/* 5. About */}
          <section className="details-block details-about-block">
            <div className="details-section-heading">
              <div>
                <h2>About</h2>
                <p>Full synopsis and production details</p>
              </div>
            </div>

            <div className="details-about-card">
              <div className="details-about-main">
                <h3 className="details-about-title">{title}</h3>
                {details.tagline && (
                  <p className="details-about-tagline">&ldquo;{details.tagline}&rdquo;</p>
                )}
                <p className="details-about-overview">
                  {details.overview || "No synopsis available yet."}
                </p>
                {details.genres?.length > 0 && (
                  <div className="details-about-genres">
                    {details.genres.map((g) => (
                      <Link
                        key={g.id}
                        href={`/${type === "tv" ? "tv" : "movies"}?genre=${g.id}`}
                        className="details-about-genre-chip"
                      >
                        {g.name}
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              <div className="details-about-facts">
                {aboutRows.map((row) => (
                  <div key={row.label} className="details-fact-item">
                    <span className="details-fact-label">{row.label}</span>
                    <span className="details-fact-value">{row.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Video Lightbox Modal (Trailers & Extras) */}
      {activeVideo && (
        <div
          className="details-lightbox-overlay"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveVideo(null);
          }}
        >
          <div className="details-video-modal">
            <div className="details-modal-top">
              <span className="details-modal-title">{activeVideo.name}</span>
              <button
                type="button"
                className="details-modal-close"
                onClick={() => setActiveVideo(null)}
                aria-label="Close video"
              >
                <ion-icon name="close-outline"></ion-icon>
              </button>
            </div>
            <div className="details-video-frame-wrap">
              <iframe
                src={`https://www.youtube.com/embed/${activeVideo.key}?autoplay=1&rel=0`}
                title={activeVideo.name}
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}

      {/* Photo Lightbox Modal (Stills / Posters) */}
      {lightboxIndex !== null && activePhotos[lightboxIndex] && (
        <div
          className="details-lightbox-overlay"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxIndex(null);
          }}
        >
          <button
            type="button"
            className="details-lb-nav prev"
            aria-label="Previous photo"
            onClick={() =>
              setLightboxIndex(
                (lightboxIndex - 1 + activePhotos.length) % activePhotos.length
              )
            }
          >
            <ion-icon name="chevron-back-outline"></ion-icon>
          </button>

          <div className="details-lb-content">
            <img
              src={`https://image.tmdb.org/t/p/${photoTab === "stills" ? "w1280" : "w780"}${activePhotos[lightboxIndex].file_path}`}
              alt={`${title} photo`}
            />
            <div className="details-lb-footer">
              <span>
                {photoTab === "stills" ? "Still" : "Poster"} {lightboxIndex + 1} of{" "}
                {activePhotos.length}
              </span>
              <button
                type="button"
                className="details-modal-close"
                onClick={() => setLightboxIndex(null)}
                aria-label="Close photo"
              >
                <ion-icon name="close-outline"></ion-icon>
              </button>
            </div>
          </div>

          <button
            type="button"
            className="details-lb-nav next"
            aria-label="Next photo"
            onClick={() =>
              setLightboxIndex((lightboxIndex + 1) % activePhotos.length)
            }
          >
            <ion-icon name="chevron-forward-outline"></ion-icon>
          </button>
        </div>
      )}

      {/* Actor Bio & Filmography Modal */}
      <CastModal
        isOpen={castModalOpen}
        actorId={selectedActorId}
        onClose={() => setCastModalOpen(false)}
      />

      {/* Toast Notifications */}
      <div
        style={{
          position: "fixed",
          bottom: "25px",
          right: "25px",
          display: "flex",
          flexDirection: "column",
          gap: "10px",
          zIndex: 9999,
          pointerEvents: "none",
        }}
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            style={{
              background: "rgba(20,20,20,0.95)",
              backdropFilter: "blur(15px)",
              WebkitBackdropFilter: "blur(15px)",
              border: "1px solid rgba(255,255,255,0.08)",
              color: "white",
              padding: "12px 20px",
              borderRadius: "8px",
              fontSize: "0.88rem",
              fontWeight: 600,
              boxShadow: "0 8px 24px rgba(0,0,0,0.5)",
              display: "flex",
              alignItems: "center",
              gap: "10px",
              pointerEvents: "auto",
            }}
          >
            <ion-icon
              name="bookmark"
              style={{ color: "#e50914", fontSize: "1.1rem" }}
            ></ion-icon>
            {t.message}
          </div>
        ))}
      </div>

      <style jsx>{`
        .details-coming-soon-banner {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 5px 12px;
          border-radius: 99px;
          background: rgba(245, 197, 24, 0.14);
          border: 1px solid rgba(245, 197, 24, 0.38);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          color: #ffd659;
          font-size: 0.74rem;
          font-weight: 700;
          letter-spacing: 0.04em;
          text-transform: uppercase;
          margin-bottom: 14px;
        }
        .details-cs-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #f5c518;
          box-shadow: 0 0 8px rgba(245, 197, 24, 0.9);
        }
        .details-btn-coming-soon {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 10px 22px;
          border-radius: 6px;
          background: rgba(245, 197, 24, 0.16);
          border: 1px solid rgba(245, 197, 24, 0.35);
          color: #ffd659;
          font-size: 0.92rem;
          font-weight: 700;
        }

        .details-block {
          padding-bottom: 12px;
        }
        .details-about-block {
          padding-bottom: 56px;
        }

        /* Glass pill switcher */
        .details-pill-switch {
          display: inline-flex;
          align-items: center;
          gap: 3px;
          padding: 4px;
          border-radius: 99px;
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.08);
          flex-shrink: 0;
        }
        .details-pill-btn {
          padding: 6px 14px;
          border-radius: 99px;
          background: transparent;
          color: rgba(255, 255, 255, 0.56);
          font-size: 0.78rem;
          font-weight: 600;
          transition: all 0.16s ease;
        }
        .details-pill-btn:hover {
          color: #ffffff;
          background: rgba(255, 255, 255, 0.08);
        }
        .details-pill-btn.active {
          background: rgba(255, 255, 255, 0.14);
          color: #ffffff;
        }

        /* Shared horizontal row */
        .details-horizontal-scroll {
          display: flex;
          gap: 14px;
          overflow-x: auto;
          padding-bottom: 12px;
          scrollbar-width: none;
        }
        .details-horizontal-scroll::-webkit-scrollbar {
          display: none;
        }

        /* Trailers & Extras cards */
        .details-video-card {
          flex: 0 0 280px;
          display: flex;
          flex-direction: column;
          gap: 8px;
          background: transparent;
          text-align: left;
          padding: 0;
        }
        .details-video-thumb {
          position: relative;
          width: 100%;
          aspect-ratio: 16 / 9;
          border-radius: 10px;
          overflow: hidden;
          background: #141418;
          border: 1px solid rgba(255, 255, 255, 0.08);
          transition: border-color 0.2s ease, transform 0.2s ease;
        }
        .details-video-card:hover .details-video-thumb {
          border-color: rgba(255, 255, 255, 0.24);
          transform: translateY(-3px);
        }
        .details-video-thumb img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          transition: transform 0.3s ease;
        }
        .details-video-card:hover .details-video-thumb img {
          transform: scale(1.05);
        }
        .details-video-thumb-scrim {
          position: absolute;
          inset: 0;
          background: linear-gradient(
            to top,
            rgba(0, 0, 0, 0.65) 0%,
            rgba(0, 0, 0, 0.15) 60%,
            transparent 100%
          );
        }
        .details-video-type-pill {
          position: absolute;
          top: 8px;
          left: 8px;
          padding: 3px 9px;
          border-radius: 99px;
          background: rgba(10, 10, 12, 0.78);
          border: 1px solid rgba(255, 255, 255, 0.14);
          backdrop-filter: blur(8px);
          color: #ffffff;
          font-size: 0.66rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }
        .details-video-play-circle {
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          width: 44px;
          height: 44px;
          border-radius: 50%;
          background: rgba(255, 255, 255, 0.2);
          border: 1px solid rgba(255, 255, 255, 0.35);
          backdrop-filter: blur(8px);
          color: #ffffff;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.2rem;
          padding-left: 2px;
          transition: background 0.18s ease, transform 0.18s ease;
        }
        .details-video-card:hover .details-video-play-circle {
          background: #e50914;
          border-color: #e50914;
          transform: translate(-50%, -50%) scale(1.08);
        }
        .details-video-card-title {
          font-size: 0.82rem;
          font-weight: 600;
          color: rgba(255, 255, 255, 0.9);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          width: 100%;
        }

        .details-cast-fallback {
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 2rem;
          font-weight: 800;
          color: var(--text-secondary);
          background: #1a1a1a;
        }

        /* Photos (Stills & Posters) */
        .details-photo-card {
          position: relative;
          border-radius: 10px;
          overflow: hidden;
          background: #141418;
          border: 1px solid rgba(255, 255, 255, 0.08);
          padding: 0;
          flex-shrink: 0;
          transition: transform 0.22s ease, border-color 0.22s ease;
        }
        .details-photo-card.still {
          flex: 0 0 280px;
          aspect-ratio: 16 / 9;
        }
        .details-photo-card.poster {
          flex: 0 0 155px;
          aspect-ratio: 2 / 3;
        }
        .details-photo-card img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          transition: transform 0.32s ease;
        }
        .details-photo-card:hover {
          transform: translateY(-4px);
          border-color: rgba(255, 255, 255, 0.25);
        }
        .details-photo-card:hover img {
          transform: scale(1.05);
        }
        .details-photo-zoom {
          position: absolute;
          right: 8px;
          bottom: 8px;
          width: 30px;
          height: 30px;
          border-radius: 50%;
          background: rgba(10, 10, 12, 0.72);
          border: 1px solid rgba(255, 255, 255, 0.16);
          color: #ffffff;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.9rem;
          opacity: 0;
          transition: opacity 0.18s ease;
        }
        .details-photo-card:hover .details-photo-zoom {
          opacity: 1;
        }

        /* About Section */
        .details-about-card {
          display: grid;
          grid-template-columns: 1.25fr 1fr;
          gap: 28px;
          padding: 26px;
          border-radius: 16px;
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.07);
        }
        .details-about-title {
          margin: 0 0 6px;
          font-size: 1.2rem;
          font-weight: 700;
          color: #ffffff;
        }
        .details-about-tagline {
          margin: 0 0 12px;
          font-size: 0.88rem;
          font-style: italic;
          color: rgba(255, 255, 255, 0.56);
        }
        .details-about-overview {
          margin: 0 0 16px;
          font-size: 0.88rem;
          line-height: 1.7;
          color: rgba(255, 255, 255, 0.75);
        }
        .details-about-genres {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }
        .details-about-genre-chip {
          padding: 5px 12px;
          border-radius: 99px;
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(255, 255, 255, 0.09);
          font-size: 0.76rem;
          font-weight: 600;
          color: rgba(255, 255, 255, 0.82);
          transition: background 0.15s ease, color 0.15s ease;
        }
        .details-about-genre-chip:hover {
          background: rgba(255, 255, 255, 0.14);
          color: #ffffff;
        }
        .details-about-facts {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px 18px;
          align-content: start;
          padding-left: 24px;
          border-left: 1px solid rgba(255, 255, 255, 0.07);
        }
        .details-fact-item {
          display: flex;
          flex-direction: column;
          gap: 3px;
        }
        .details-fact-label {
          font-size: 0.68rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: rgba(255, 255, 255, 0.4);
        }
        .details-fact-value {
          font-size: 0.84rem;
          font-weight: 600;
          color: rgba(255, 255, 255, 0.9);
          line-height: 1.4;
        }

        /* Video & Photo Lightbox Modals */
        .details-lightbox-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.88);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          z-index: 9999;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          gap: 16px;
        }
        .details-video-modal {
          width: 100%;
          max-width: 940px;
          background: #0d0d10;
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 16px;
          overflow: hidden;
          box-shadow: 0 32px 90px rgba(0, 0, 0, 0.88);
        }
        .details-modal-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 14px 18px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        }
        .details-modal-title {
          font-size: 0.94rem;
          font-weight: 700;
          color: #ffffff;
        }
        .details-modal-close {
          width: 34px;
          height: 34px;
          border-radius: 50%;
          border: 1px solid rgba(255, 255, 255, 0.12);
          background: rgba(255, 255, 255, 0.06);
          color: rgba(255, 255, 255, 0.8);
          font-size: 1.2rem;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .details-modal-close:hover {
          background: rgba(255, 255, 255, 0.16);
          color: #ffffff;
        }
        .details-video-frame-wrap {
          position: relative;
          width: 100%;
          aspect-ratio: 16 / 9;
          background: #000000;
        }
        .details-video-frame-wrap iframe {
          width: 100%;
          height: 100%;
          border: none;
          display: block;
        }
        .details-lb-content {
          max-width: min(86vw, 1080px);
          max-height: 86vh;
          display: flex;
          flex-direction: column;
          gap: 12px;
          align-items: center;
        }
        .details-lb-content img {
          max-width: 100%;
          max-height: 78vh;
          border-radius: 12px;
          border: 1px solid rgba(255, 255, 255, 0.12);
          object-fit: contain;
        }
        .details-lb-footer {
          display: flex;
          align-items: center;
          gap: 14px;
          font-size: 0.82rem;
          color: rgba(255, 255, 255, 0.72);
        }
        .details-lb-nav {
          width: 42px;
          height: 42px;
          border-radius: 50%;
          background: rgba(255, 255, 255, 0.08);
          border: 1px solid rgba(255, 255, 255, 0.14);
          color: #ffffff;
          font-size: 1.3rem;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .details-lb-nav:hover {
          background: rgba(255, 255, 255, 0.18);
        }

        @media (max-width: 860px) {
          .details-about-card {
            grid-template-columns: 1fr;
          }
          .details-about-facts {
            padding-left: 0;
            padding-top: 20px;
            border-left: none;
            border-top: 1px solid rgba(255, 255, 255, 0.07);
          }
        }
        @media (max-width: 600px) {
          .details-video-card,
          .details-photo-card.still {
            flex: 0 0 230px;
          }
          .details-photo-card.poster {
            flex: 0 0 132px;
          }
          .details-about-facts {
            grid-template-columns: 1fr;
          }
          .details-lb-nav {
            display: none;
          }
        }
      `}</style>
    </>
  );
}
