"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { isComingSoon } from "@/config/tmdb";

function formatFullDate(dateStr) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

function calcAge(birthday, deathday) {
  if (!birthday || !/^\d{4}-\d{2}-\d{2}$/.test(birthday)) return null;
  const [by, bm, bd] = birthday.split("-").map(Number);
  const end =
    deathday && /^\d{4}-\d{2}-\d{2}$/.test(deathday)
      ? deathday.split("-").map(Number)
      : (() => {
          const now = new Date();
          return [now.getUTCFullYear(), now.getUTCMonth() + 1, now.getUTCDate()];
        })();
  let age = end[0] - by;
  if (end[1] < bm || (end[1] === bm && end[2] < bd)) age--;
  return age >= 0 ? age : null;
}

function isSelfAppearance(item) {
  const ch = (item.character || "").trim().toLowerCase();
  const genres = item.genre_ids || [];
  if (genres.includes(10767) || genres.includes(10763)) return true; // Talk / News
  if (!ch) return false;
  return (
    ch === "self" ||
    ch === "himself" ||
    ch === "herself" ||
    ch.startsWith("self ") ||
    ch.startsWith("self -") ||
    ch.includes("(archive footage)")
  );
}

function normalizeCredit(item, roleLabel, bucket) {
  const mediaType = item.media_type === "tv" || (!item.title && item.name) ? "tv" : "movie";
  const dateStr = item.release_date || item.first_air_date || "";
  const year = dateStr ? dateStr.slice(0, 4) : "";
  return {
    id: item.id,
    mediaType,
    title: item.title || item.name || "Untitled",
    poster_path: item.poster_path || "",
    backdrop_path: item.backdrop_path || "",
    release_date: item.release_date || "",
    first_air_date: item.first_air_date || "",
    dateStr,
    year,
    vote_average: item.vote_average || 0,
    vote_count: item.vote_count || 0,
    popularity: item.popularity || 0,
    role: roleLabel || "",
    bucket,
  };
}

function dedupeCredits(list) {
  const map = new Map();
  for (const item of list) {
    const key = `${item.mediaType}-${item.id}`;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, item);
    } else if (item.role && !existing.role.includes(item.role)) {
      existing.role = existing.role ? `${existing.role} / ${item.role}` : item.role;
    }
  }
  return Array.from(map.values());
}

export default function PersonClient({ person }) {
  const [bioExpanded, setBioExpanded] = useState(false);

  const rawCast = person.combined_credits?.cast || [];
  const rawCrew = person.combined_credits?.crew || [];

  const buckets = useMemo(() => {
    const acting = dedupeCredits(
      rawCast
        .filter((i) => !isSelfAppearance(i))
        .map((i) => normalizeCredit(i, i.character, "acting"))
    );
    const appearances = dedupeCredits(
      rawCast
        .filter((i) => isSelfAppearance(i))
        .map((i) => normalizeCredit(i, i.character || "Self", "appearances"))
    );
    const writing = dedupeCredits(
      rawCrew
        .filter((i) => i.department === "Writing")
        .map((i) => normalizeCredit(i, i.job, "writing"))
    );
    const producing = dedupeCredits(
      rawCrew
        .filter((i) => i.department === "Production")
        .map((i) => normalizeCredit(i, i.job, "producing"))
    );
    const crew = dedupeCredits(
      rawCrew
        .filter((i) => i.department !== "Writing" && i.department !== "Production")
        .map((i) => normalizeCredit(i, i.job || i.department, "crew"))
    );
    const all = dedupeCredits([
      ...acting,
      ...writing,
      ...producing,
      ...crew,
      ...appearances,
    ]);

    return { all, acting, writing, producing, crew, appearances };
  }, [rawCast, rawCrew]);

  const defaultTab =
    person.known_for_department === "Directing" && buckets.crew.length > 0
      ? "crew"
      : person.known_for_department === "Writing" && buckets.writing.length > 0
        ? "writing"
        : person.known_for_department === "Production" && buckets.producing.length > 0
          ? "producing"
          : buckets.acting.length > 0
            ? "acting"
            : "all";

  const [activeTab, setActiveTab] = useState(defaultTab);
  const [mediaFilter, setMediaFilter] = useState("all"); // "all" | "movie" | "tv"
  const [sortBy, setSortBy] = useState("newest"); // "newest" | "oldest" | "top_rated" | "popular"

  const knownFor = useMemo(() => {
    const primaryPool =
      buckets.acting.length >= 4
        ? buckets.acting
        : buckets.all.filter((i) => i.bucket !== "appearances");
    const source = primaryPool.length > 0 ? primaryPool : buckets.all;

    return [...source]
      .filter((i) => i.poster_path)
      .sort((a, b) => {
        const scoreA = (a.vote_count || 0) * 0.6 + (a.popularity || 0) * 4;
        const scoreB = (b.vote_count || 0) * 0.6 + (b.popularity || 0) * 4;
        return scoreB - scoreA;
      })
      .slice(0, 14);
  }, [buckets]);

  const heroBackdrop = useMemo(() => {
    const withBg = knownFor.find((i) => i.backdrop_path) || buckets.all.find((i) => i.backdrop_path);
    return withBg?.backdrop_path
      ? `https://image.tmdb.org/t/p/original${withBg.backdrop_path}`
      : "";
  }, [knownFor, buckets.all]);

  const filteredFilmography = useMemo(() => {
    let list = [...(buckets[activeTab] || buckets.all)];

    if (mediaFilter !== "all") {
      list = list.filter((i) => i.mediaType === mediaFilter);
    }

    list.sort((a, b) => {
      if (sortBy === "oldest") {
        if (!a.dateStr && !b.dateStr) return 0;
        if (!a.dateStr) return 1;
        if (!b.dateStr) return -1;
        return a.dateStr.localeCompare(b.dateStr);
      }
      if (sortBy === "top_rated") {
        return (b.vote_average || 0) - (a.vote_average || 0);
      }
      if (sortBy === "popular") {
        return (b.popularity || 0) - (a.popularity || 0);
      }
      // newest
      if (!a.dateStr && !b.dateStr) return (b.popularity || 0) - (a.popularity || 0);
      if (!a.dateStr) return 1;
      if (!b.dateStr) return -1;
      return b.dateStr.localeCompare(a.dateStr);
    });

    return list;
  }, [buckets, activeTab, mediaFilter, sortBy]);

  const tabs = [
    { id: "all",         label: "All",         count: buckets.all.length },
    { id: "acting",      label: "Acting",      count: buckets.acting.length },
    { id: "writing",     label: "Writing",     count: buckets.writing.length },
    { id: "producing",   label: "Producing",   count: buckets.producing.length },
    { id: "crew",        label: "Crew",        count: buckets.crew.length },
    { id: "appearances", label: "Appearances", count: buckets.appearances.length },
  ].filter((t) => t.id === "all" || t.count > 0);

  const portraitUrl = person.profile_path
    ? `https://image.tmdb.org/t/p/w500${person.profile_path}`
    : "";
  const bornText = formatFullDate(person.birthday);
  const diedText = formatFullDate(person.deathday);
  const age = calcAge(person.birthday, person.deathday);
  const imdbId = person.external_ids?.imdb_id || person.imdb_id;
  const bio = person.biography || "";
  const showBioToggle = bio.length > 260;

  return (
    <div className="person-page">
      {/* Hero Banner */}
      <section
        className="person-hero"
        style={
          heroBackdrop
            ? { backgroundImage: `url('${heroBackdrop}')` }
            : undefined
        }
      >
        <div className="person-hero-scrim" />
        <div className="container person-hero-inner">
          <div className="person-avatar-wrap">
            {portraitUrl ? (
              <img src={portraitUrl} alt={person.name} className="person-avatar" />
            ) : (
              <div className="person-avatar person-avatar-fallback">
                {person.name?.charAt(0) || "?"}
              </div>
            )}
          </div>

          <div className="person-hero-info">
            {person.known_for_department && (
              <div className="person-dept">
                {person.known_for_department.toUpperCase()}
              </div>
            )}
            <h1 className="person-name">{person.name}</h1>

            {(bornText || person.place_of_birth || age !== null) && (
              <div className="person-birth-line">
                {bornText && <span>Born {bornText}</span>}
                {person.place_of_birth && <span> in {person.place_of_birth}</span>}
                {age !== null && !diedText && <span> &middot; Age {age}</span>}
                {diedText && (
                  <span>
                    {" "}&middot; Died {diedText}
                    {age !== null ? ` (Age ${age})` : ""}
                  </span>
                )}
              </div>
            )}

            {bio && (
              <div className="person-bio-wrap">
                <p className={`person-bio ${bioExpanded ? "expanded" : ""}`}>
                  {bio}
                </p>
                {showBioToggle && (
                  <button
                    type="button"
                    className="person-bio-toggle"
                    onClick={() => setBioExpanded((prev) => !prev)}
                  >
                    {bioExpanded ? "Less" : "More"}
                  </button>
                )}
              </div>
            )}

            {imdbId && (
              <a
                href={`https://www.imdb.com/name/${imdbId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="person-imdb-btn"
              >
                <span>IMDb</span>
                <ion-icon name="open-outline"></ion-icon>
              </a>
            )}
          </div>
        </div>
      </section>

      <div className="container person-body">
        {/* Known For Horizontal Poster Row */}
        {knownFor.length > 0 && (
          <section className="person-known-section">
            <h2 className="person-section-title">Known For</h2>
            <div className="person-known-scroll">
              {knownFor.map((item) => {
                const comingSoon = isComingSoon(item);
                return (
                  <Link
                    key={`kf-${item.mediaType}-${item.id}`}
                    href={`/details?id=${item.id}&type=${item.mediaType}`}
                    className="person-known-card"
                  >
                    <div className="person-poster-frame">
                      {comingSoon && (
                        <div className="card-coming-soon-badge">Coming Soon</div>
                      )}
                      <img
                        src={`https://image.tmdb.org/t/p/w342${item.poster_path}`}
                        alt={item.title}
                        loading="lazy"
                      />
                    </div>
                    <div className="person-card-title" title={item.title}>
                      {item.title}
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* Filmography Section */}
        <section className="person-filmo-section">
          <div className="person-filmo-header">
            <div className="person-filmo-left">
              <h2 className="person-section-title" style={{ marginBottom: 0 }}>
                Filmography
                <span className="person-filmo-total">
                  {filteredFilmography.length}
                </span>
              </h2>

              <div className="person-tabs" role="tablist" aria-label="Credit roles">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab.id}
                    className={`person-tab-btn ${activeTab === tab.id ? "active" : ""}`}
                    onClick={() => setActiveTab(tab.id)}
                  >
                    <span>{tab.label}</span>
                    <span className="person-tab-count">{tab.count}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="person-filmo-controls">
              <div className="person-select-pill">
                <select
                  aria-label="Filter media type"
                  value={mediaFilter}
                  onChange={(e) => setMediaFilter(e.target.value)}
                >
                  <option value="all">Movies &amp; Shows</option>
                  <option value="movie">Movies Only</option>
                  <option value="tv">TV Shows Only</option>
                </select>
                <ion-icon name="chevron-down-outline"></ion-icon>
              </div>

              <div className="person-select-pill">
                <select
                  aria-label="Sort filmography"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                >
                  <option value="newest">Newest</option>
                  <option value="oldest">Oldest</option>
                  <option value="popular">Most Popular</option>
                  <option value="top_rated">Top Rated</option>
                </select>
                <ion-icon name="chevron-down-outline"></ion-icon>
              </div>
            </div>
          </div>

          {filteredFilmography.length > 0 ? (
            <div className="person-filmo-grid">
              {filteredFilmography.map((item) => {
                const comingSoon = isComingSoon(item);
                const posterSrc = item.poster_path
                  ? `https://image.tmdb.org/t/p/w342${item.poster_path}`
                  : item.backdrop_path
                    ? `https://image.tmdb.org/t/p/w500${item.backdrop_path}`
                    : "";

                return (
                  <Link
                    key={`filmo-${item.mediaType}-${item.id}`}
                    href={`/details?id=${item.id}&type=${item.mediaType}`}
                    className="person-filmo-card"
                  >
                    <div className="person-poster-frame">
                      {comingSoon && (
                        <div className="card-coming-soon-badge">Coming Soon</div>
                      )}
                      {posterSrc ? (
                        <img src={posterSrc} alt={item.title} loading="lazy" />
                      ) : (
                        <div className="person-poster-fallback">
                          <ion-icon name="film-outline"></ion-icon>
                          <span>{item.title}</span>
                        </div>
                      )}
                    </div>
                    <div className="person-card-title" title={item.title}>
                      {item.title}
                    </div>
                    {(item.year || item.role) && (
                      <div
                        className="person-card-sub"
                        title={`${item.year}${item.year && item.role ? " · " : ""}${item.role}`}
                      >
                        {item.year}
                        {item.year && item.role ? " · " : ""}
                        {item.role}
                      </div>
                    )}
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="person-empty">
              No credits match the selected filter.
            </div>
          )}
        </section>
      </div>

      <style jsx>{`
        .person-page {
          min-height: 100vh;
          padding-bottom: 70px;
        }
        .person-hero {
          position: relative;
          padding-top: calc(var(--header-height) + 48px);
          padding-bottom: 44px;
          background-size: cover;
          background-position: center 20%;
          background-repeat: no-repeat;
        }
        .person-hero-scrim {
          position: absolute;
          inset: 0;
          background:
            linear-gradient(
              to top,
              #0a0a0a 0%,
              rgba(10, 10, 10, 0.86) 45%,
              rgba(10, 10, 10, 0.52) 100%
            ),
            linear-gradient(
              to right,
              rgba(10, 10, 10, 0.92) 0%,
              rgba(10, 10, 10, 0.65) 55%,
              rgba(10, 10, 10, 0.25) 100%
            );
          pointer-events: none;
        }
        .person-hero-inner {
          position: relative;
          z-index: 2;
          display: flex;
          align-items: flex-start;
          gap: 32px;
        }
        .person-avatar-wrap {
          flex-shrink: 0;
        }
        .person-avatar {
          width: 176px;
          height: 176px;
          border-radius: 50%;
          object-fit: cover;
          object-position: center top;
          border: 1px solid rgba(255, 255, 255, 0.16);
          box-shadow: 0 18px 45px rgba(0, 0, 0, 0.75);
          background: #16161a;
          display: block;
        }
        .person-avatar-fallback {
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 3.2rem;
          font-weight: 800;
          color: rgba(255, 255, 255, 0.45);
        }
        .person-hero-info {
          flex: 1;
          min-width: 0;
          max-width: 780px;
        }
        .person-dept {
          font-size: 0.72rem;
          font-weight: 700;
          letter-spacing: 0.1em;
          color: rgba(255, 255, 255, 0.55);
          margin-bottom: 6px;
        }
        .person-name {
          margin: 0 0 8px;
          font-size: clamp(2rem, 4vw, 3rem);
          font-weight: 800;
          letter-spacing: -0.02em;
          color: #ffffff;
          line-height: 1.08;
        }
        .person-birth-line {
          font-size: 0.84rem;
          color: rgba(255, 255, 255, 0.58);
          margin-bottom: 14px;
          line-height: 1.5;
        }
        .person-bio-wrap {
          margin-bottom: 16px;
        }
        .person-bio {
          margin: 0;
          font-size: 0.87rem;
          line-height: 1.65;
          color: rgba(255, 255, 255, 0.8);
          display: -webkit-box;
          -webkit-line-clamp: 4;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
        .person-bio.expanded {
          display: block;
          -webkit-line-clamp: unset;
        }
        .person-bio-toggle {
          margin-top: 6px;
          background: none;
          border: none;
          padding: 0;
          color: #ffffff;
          font-size: 0.82rem;
          font-weight: 700;
          cursor: pointer;
          opacity: 0.9;
        }
        .person-bio-toggle:hover {
          opacity: 1;
          text-decoration: underline;
        }
        .person-imdb-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 7px 14px;
          border-radius: 99px;
          background: rgba(255, 255, 255, 0.1);
          border: 1px solid rgba(255, 255, 255, 0.14);
          backdrop-filter: blur(8px);
          color: #ffffff;
          font-size: 0.78rem;
          font-weight: 700;
          transition: background 0.16s ease, border-color 0.16s ease;
        }
        .person-imdb-btn:hover {
          background: rgba(255, 255, 255, 0.18);
          border-color: rgba(255, 255, 255, 0.25);
        }

        .person-body {
          padding-top: 6px;
        }
        .person-section-title {
          display: inline-flex;
          align-items: baseline;
          gap: 10px;
          font-size: 1.18rem;
          font-weight: 700;
          color: #ffffff;
          margin: 0 0 14px;
        }
        .person-filmo-total {
          font-size: 0.85rem;
          font-weight: 600;
          color: rgba(255, 255, 255, 0.42);
        }

        /* Known For row */
        .person-known-section {
          margin-bottom: 34px;
        }
        .person-known-scroll {
          display: flex;
          gap: 14px;
          overflow-x: auto;
          padding: 4px 2px 10px;
          scrollbar-width: none;
        }
        .person-known-scroll::-webkit-scrollbar {
          display: none;
        }
        .person-known-card {
          flex: 0 0 164px;
          display: flex;
          flex-direction: column;
          gap: 8px;
          text-decoration: none;
          transition: transform 0.22s ease;
        }
        .person-known-card:hover {
          transform: translateY(-4px);
        }

        .person-poster-frame {
          position: relative;
          width: 100%;
          aspect-ratio: 2 / 3;
          border-radius: 10px;
          overflow: hidden;
          background: #161619;
          border: 1px solid rgba(255, 255, 255, 0.08);
          transition: border-color 0.2s ease, box-shadow 0.2s ease;
        }
        .person-known-card:hover .person-poster-frame,
        .person-filmo-card:hover .person-poster-frame {
          border-color: rgba(255, 255, 255, 0.22);
          box-shadow: 0 12px 30px rgba(0, 0, 0, 0.65);
        }
        .person-poster-frame img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          transition: transform 0.3s ease;
        }
        .person-known-card:hover .person-poster-frame img,
        .person-filmo-card:hover .person-poster-frame img {
          transform: scale(1.04);
        }
        .person-poster-fallback {
          width: 100%;
          height: 100%;
          padding: 14px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 8px;
          text-align: center;
          color: rgba(255, 255, 255, 0.45);
          font-size: 0.78rem;
          font-weight: 600;
        }
        .person-poster-fallback ion-icon {
          font-size: 1.8rem;
          opacity: 0.35;
        }
        .person-card-title {
          font-size: 0.83rem;
          font-weight: 700;
          color: #ffffff;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .person-card-sub {
          font-size: 0.73rem;
          color: rgba(255, 255, 255, 0.5);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        /* Filmography Header & Controls */
        .person-filmo-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 14px;
          margin-bottom: 20px;
        }
        .person-filmo-left {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 16px;
        }
        .person-tabs {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 6px;
        }
        .person-tab-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 7px 13px;
          border-radius: 99px;
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.09);
          color: rgba(255, 255, 255, 0.72);
          font-size: 0.78rem;
          font-weight: 600;
          transition: all 0.16s ease;
        }
        .person-tab-btn:hover {
          background: rgba(255, 255, 255, 0.1);
          color: #ffffff;
        }
        .person-tab-btn.active {
          background: #ffffff;
          border-color: #ffffff;
          color: #0a0a0a;
        }
        .person-tab-count {
          font-size: 0.72rem;
          opacity: 0.65;
        }
        .person-filmo-controls {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
        }
        .person-select-pill {
          position: relative;
          display: inline-flex;
          align-items: center;
          height: 36px;
          padding: 0 12px;
          border-radius: 99px;
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(255, 255, 255, 0.1);
          color: #ffffff;
        }
        .person-select-pill select {
          appearance: none;
          -webkit-appearance: none;
          background: transparent;
          border: none;
          outline: none;
          color: #ffffff;
          font-family: inherit;
          font-size: 0.78rem;
          font-weight: 600;
          padding-right: 18px;
          cursor: pointer;
        }
        .person-select-pill select option {
          background: #121215;
          color: #ffffff;
        }
        .person-select-pill ion-icon {
          position: absolute;
          right: 11px;
          font-size: 0.8rem;
          color: rgba(255, 255, 255, 0.55);
          pointer-events: none;
        }

        /* Filmography 7-col Poster Grid */
        .person-filmo-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(168px, 1fr));
          gap: 22px 16px;
        }
        .person-filmo-card {
          display: flex;
          flex-direction: column;
          gap: 7px;
          min-width: 0;
          text-decoration: none;
          transition: transform 0.22s ease;
        }
        .person-filmo-card:hover {
          transform: translateY(-4px);
        }
        .person-empty {
          padding: 48px 20px;
          text-align: center;
          color: var(--text-secondary);
          border-radius: 14px;
          background: rgba(255, 255, 255, 0.02);
          border: 1px solid rgba(255, 255, 255, 0.06);
        }

        @media (max-width: 720px) {
          .person-hero-inner {
            flex-direction: column;
            align-items: center;
            text-align: center;
            gap: 20px;
          }
          .person-avatar {
            width: 136px;
            height: 136px;
          }
          .person-known-card {
            flex: 0 0 132px;
          }
          .person-filmo-grid {
            grid-template-columns: repeat(auto-fill, minmax(128px, 1fr));
            gap: 16px 12px;
          }
        }
      `}</style>
    </div>
  );
}
