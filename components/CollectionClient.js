"use client";

import Link from "next/link";
import { useRef } from "react";
import { useRouter } from "next/navigation";
import { formatReleaseDate } from "@/config/tmdb";
import { triggerMacOpenTransition } from "@/lib/cineMotion";

function formatTotalDuration(totalMinutes) {
  if (!totalMinutes || totalMinutes <= 0) return "";
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours > 0 && mins > 0) return `${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h`;
  return `${mins}m`;
}

function formatPartRuntime(mins) {
  if (!mins || mins <= 0) return "";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export default function CollectionClient({ collection, parts = [], moreFranchises = [] }) {
  const router = useRouter();
  const moreRowRef = useRef(null);

  const heroBg =
    collection.backdrop_path ||
    parts.find((p) => p.backdrop_path)?.backdrop_path ||
    "";
  const heroBgUrl = heroBg ? `https://image.tmdb.org/t/p/original${heroBg}` : "";

  const years = parts
    .map((p) => (p.release_date ? Number(p.release_date.slice(0, 4)) : null))
    .filter((y) => Boolean(y));
  const yearRange =
    years.length > 0
      ? Math.min(...years) === Math.max(...years)
        ? String(Math.min(...years))
        : `${Math.min(...years)}–${Math.max(...years)}`
      : "";

  const totalMinutes = parts.reduce((sum, p) => sum + (p.runtime || 0), 0);
  const totalDurationLabel = formatTotalDuration(totalMinutes);

  const ratedParts = parts.filter((p) => p.vote_average && p.vote_average > 0);
  const avgRating =
    ratedParts.length > 0
      ? (
          Math.round(
            (ratedParts.reduce((sum, p) => sum + p.vote_average, 0) /
              ratedParts.length) *
              10
          ) / 10
        ).toFixed(1)
      : null;

  const firstWatchable = parts.find((p) => !p.comingSoon) || parts[0];

  const scrollMore = (dir) => {
    if (!moreRowRef.current) return;
    moreRowRef.current.scrollBy({
      left: dir * Math.max(300, moreRowRef.current.clientWidth * 0.72),
      behavior: "smooth",
    });
  };

  return (
    <div className="col-page">
      {/* Full-bleed Collection Hero */}
      <section className="col-hero">
        {heroBgUrl && (
          <div
            className="col-hero-bg"
            style={{ backgroundImage: `url('${heroBgUrl}')` }}
          />
        )}
        <div className="col-hero-scrim" />

        <div className="container col-hero-inner">
          <div className="col-eyebrow">Collection</div>
          <h1 className="col-title">{collection.name}</h1>

          <div className="col-meta-row">
            <span>
              {parts.length} {parts.length === 1 ? "film" : "films"}
            </span>
            {yearRange && (
              <>
                <span className="col-meta-dot">&middot;</span>
                <span>{yearRange}</span>
              </>
            )}
            {totalDurationLabel && (
              <>
                <span className="col-meta-dot">&middot;</span>
                <span>{totalDurationLabel}</span>
              </>
            )}
            {avgRating && (
              <>
                <span className="col-meta-dot">&middot;</span>
                <span className="col-meta-rating">
                  <ion-icon name="star"></ion-icon>
                  {avgRating}
                </span>
              </>
            )}
          </div>

          {collection.overview && (
            <p className="col-overview">{collection.overview}</p>
          )}

          {firstWatchable && (
            <div className="col-cta-row">
              <Link
                href={
                  firstWatchable.comingSoon
                    ? `/details?id=${firstWatchable.id}&type=movie`
                    : `/watch?id=${firstWatchable.id}&type=movie`
                }
                className="col-start-btn"
              >
                <ion-icon name={firstWatchable.comingSoon ? "information-circle" : "play"}></ion-icon>
                <span>
                  {firstWatchable.comingSoon
                    ? `View ${firstWatchable.title}`
                    : `Start with ${firstWatchable.title}`}
                </span>
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Ordered Films Grid */}
      <div className="container col-content">
        <section className="col-order-section">
          <div className="col-section-head">
            <h2 className="col-section-title">In Order</h2>
            <p className="col-section-sub">
              Release order across {parts.length}{" "}
              {parts.length === 1 ? "title" : "titles"}
            </p>
          </div>

          <div className="col-order-grid">
            {parts.map((part, idx) => {
              const orderNum = idx + 1;
              const imgPath = part.backdrop_path || part.poster_path;
              const imgUrl = imgPath
                ? `https://image.tmdb.org/t/p/w780${imgPath}`
                : "";
              const year = part.release_date ? part.release_date.slice(0, 4) : "";
              const runtimeLabel = formatPartRuntime(part.runtime);
              const rating =
                part.vote_average && part.vote_average > 0
                  ? (Math.round(part.vote_average * 10) / 10).toFixed(1)
                  : null;

              return (
                <Link
                  key={part.id}
                  href={`/details?id=${part.id}&type=movie`}
                  className="col-order-card"
                  onClick={(e) =>
                    triggerMacOpenTransition({
                      event: e,
                      element: e.currentTarget,
                      href: `/details?id=${part.id}&type=movie`,
                      router,
                      imageSrc: imgUrl,
                      title: part.title,
                      logoUrl: part.logoUrl || "",
                      subtitle: year ? `Part ${orderNum} · ${year}` : `Part ${orderNum}`,
                    })
                  }
                >
                  <div className="col-order-thumb">
                    <span className="col-order-num">{orderNum}</span>
                    {part.comingSoon && (
                      <span className="col-order-soon">Coming Soon</span>
                    )}
                    {imgUrl ? (
                      <img src={imgUrl} alt={part.title} loading="lazy" />
                    ) : (
                      <div className="col-order-empty">
                        <ion-icon name="film-outline"></ion-icon>
                      </div>
                    )}
                    <div className="col-order-thumb-grad" />
                    {part.logoUrl ? (
                      <img
                        src={part.logoUrl}
                        alt={part.title}
                        className="col-order-logo"
                        loading="lazy"
                      />
                    ) : null}
                  </div>
                  <div className="col-order-info">
                    <div className="col-order-title">{part.title}</div>
                    <div className="col-order-meta">
                      {part.comingSoon && part.release_date ? (
                        <span>{formatReleaseDate(part.release_date)}</span>
                      ) : (
                        <>
                          {year && <span>{year}</span>}
                          {runtimeLabel && (
                            <>
                              {year && <span>&middot;</span>}
                              <span>{runtimeLabel}</span>
                            </>
                          )}
                          {rating && (
                            <>
                              {(year || runtimeLabel) && <span>&middot;</span>}
                              <span className="col-order-rating">
                                <ion-icon name="star"></ion-icon>
                                {rating}
                              </span>
                            </>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* More Franchises */}
        {moreFranchises.length > 0 && (
          <section className="col-more-section">
            <div className="col-section-head">
              <h2 className="col-section-title">More Franchises</h2>
            </div>
            <div className="movie-slider-wrapper">
              <button
                type="button"
                className="slider-btn prev"
                aria-label="Slide Left"
                onClick={() => scrollMore(-1)}
              >
                <ion-icon name="chevron-back-outline"></ion-icon>
              </button>
              <div className="home-wide-slider" ref={moreRowRef}>
                {moreFranchises.map((f) => (
                  <Link
                    key={f.id}
                    href={`/collection?id=${f.id}`}
                    className="home-landscape-card franchise-card"
                  >
                    <img
                      src={`https://image.tmdb.org/t/p/w780${f.backdropPath}`}
                      alt={f.title}
                      loading="lazy"
                    />
                    <div className="home-landscape-scrim" />
                    <div className="home-landscape-label">{f.title}</div>
                  </Link>
                ))}
              </div>
              <button
                type="button"
                className="slider-btn next"
                aria-label="Slide Right"
                onClick={() => scrollMore(1)}
              >
                <ion-icon name="chevron-forward-outline"></ion-icon>
              </button>
            </div>
          </section>
        )}
      </div>

      <style jsx global>{`
        .col-page {
          min-height: 100vh;
          background: #0a0a0c;
          padding-bottom: 72px;
        }
        .col-hero {
          position: relative;
          min-height: 540px;
          display: flex;
          align-items: flex-end;
          padding-top: calc(var(--header-height) + 40px);
          padding-bottom: 48px;
          overflow: hidden;
        }
        .col-hero-bg {
          position: absolute;
          inset: 0;
          background-size: cover;
          background-position: center 22%;
        }
        .col-hero-scrim {
          position: absolute;
          inset: 0;
          background:
            linear-gradient(
              to right,
              rgba(10, 10, 12, 0.96) 0%,
              rgba(10, 10, 12, 0.78) 42%,
              rgba(10, 10, 12, 0.25) 75%,
              rgba(10, 10, 12, 0.15) 100%
            ),
            linear-gradient(
              to top,
              #0a0a0c 0%,
              rgba(10, 10, 12, 0.65) 35%,
              rgba(10, 10, 12, 0.15) 100%
            );
        }
        .col-hero-inner {
          position: relative;
          z-index: 2;
        }
        .col-eyebrow {
          font-size: 0.72rem;
          font-weight: 700;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          color: rgba(255, 255, 255, 0.56);
          margin-bottom: 10px;
        }
        .col-title {
          margin: 0 0 14px;
          font-size: clamp(2.1rem, 4.4vw, 3.6rem);
          font-weight: 900;
          line-height: 1.04;
          letter-spacing: -0.025em;
          color: #ffffff;
          max-width: 620px;
        }
        .col-meta-row {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
          font-size: 0.88rem;
          font-weight: 600;
          color: rgba(255, 255, 255, 0.72);
          margin-bottom: 14px;
        }
        .col-meta-dot {
          color: rgba(255, 255, 255, 0.35);
        }
        .col-meta-rating {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          color: #ffffff;
        }
        .col-meta-rating ion-icon {
          color: #ffb12a;
          font-size: 0.85rem;
        }
        .col-overview {
          margin: 0 0 22px;
          max-width: 560px;
          font-size: 0.92rem;
          line-height: 1.6;
          color: rgba(255, 255, 255, 0.78);
        }
        .col-cta-row {
          display: flex;
          align-items: center;
          gap: 12px;
          flex-wrap: wrap;
        }
        .col-start-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 12px 24px;
          border-radius: 99px;
          background: #ffffff;
          color: #0b0b0e;
          font-size: 0.9rem;
          font-weight: 700;
          text-decoration: none;
          box-shadow: 0 12px 30px rgba(0, 0, 0, 0.45);
          transition: transform 0.16s ease, background 0.16s ease;
        }
        .col-start-btn:hover {
          background: rgba(255, 255, 255, 0.92);
          transform: translateY(-2px);
        }
        .col-start-btn ion-icon {
          font-size: 1rem;
        }

        .col-content {
          margin-top: 8px;
        }
        .col-section-head {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 8px;
          margin-bottom: 16px;
        }
        .col-section-title {
          margin: 0;
          font-size: 1.28rem;
          font-weight: 700;
          color: #ffffff;
          letter-spacing: -0.015em;
        }
        .col-section-sub {
          margin: 0;
          font-size: 0.8rem;
          color: rgba(255, 255, 255, 0.46);
        }

        .col-order-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(265px, 1fr));
          gap: 20px 16px;
        }
        .col-order-card {
          display: flex;
          flex-direction: column;
          gap: 9px;
          text-decoration: none;
          color: inherit;
          transition: transform 0.22s ease;
        }
        .col-order-card:hover {
          transform: translateY(-4px);
        }
        .col-order-thumb {
          position: relative;
          aspect-ratio: 16 / 9;
          border-radius: 12px;
          overflow: hidden;
          background: #141418;
          border: 1px solid rgba(255, 255, 255, 0.08);
          transition: border-color 0.2s ease, box-shadow 0.2s ease;
        }
        .col-order-card:hover .col-order-thumb {
          border-color: rgba(255, 255, 255, 0.24);
          box-shadow: 0 16px 36px rgba(0, 0, 0, 0.65);
        }
        .col-order-thumb > img:not(.col-order-logo) {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          transition: transform 0.35s ease;
        }
        .col-order-card:hover .col-order-thumb > img:not(.col-order-logo) {
          transform: scale(1.045);
        }
        .col-order-empty {
          width: 100%;
          height: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 2rem;
          color: rgba(255, 255, 255, 0.16);
        }
        .col-order-thumb-grad {
          position: absolute;
          inset: 0;
          background: linear-gradient(
            to top,
            rgba(8, 8, 10, 0.86) 0%,
            rgba(8, 8, 10, 0.15) 48%,
            transparent 100%
          );
          pointer-events: none;
        }
        .col-order-num {
          position: absolute;
          top: 9px;
          left: 9px;
          z-index: 4;
          width: 26px;
          height: 26px;
          border-radius: 50%;
          background: rgba(255, 255, 255, 0.94);
          color: #0b0b0e;
          font-size: 0.76rem;
          font-weight: 800;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);
        }
        .col-order-soon {
          position: absolute;
          top: 9px;
          right: 9px;
          z-index: 4;
          padding: 3px 9px;
          border-radius: 99px;
          background: rgba(245, 197, 24, 0.22);
          border: 1px solid rgba(245, 197, 24, 0.45);
          color: #ffd659;
          font-size: 0.65rem;
          font-weight: 800;
          letter-spacing: 0.04em;
          text-transform: uppercase;
          backdrop-filter: blur(8px);
        }
        .col-order-logo {
          position: absolute;
          left: 12px;
          bottom: 10px;
          z-index: 3;
          max-height: 38px;
          max-width: 66%;
          width: auto;
          object-fit: contain;
          object-position: left bottom;
          filter: drop-shadow(0 3px 10px rgba(0, 0, 0, 0.85));
          pointer-events: none;
        }
        .col-order-info {
          padding: 0 2px;
        }
        .col-order-title {
          font-size: 0.88rem;
          font-weight: 700;
          color: #ffffff;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          margin-bottom: 3px;
        }
        .col-order-meta {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 0.74rem;
          color: rgba(255, 255, 255, 0.52);
        }
        .col-order-rating {
          display: inline-flex;
          align-items: center;
          gap: 3px;
          color: #ffb12a;
          font-weight: 600;
        }
        .col-order-rating ion-icon {
          font-size: 0.7rem;
        }

        .col-more-section {
          margin-top: 48px;
        }

        @media (max-width: 640px) {
          .col-hero {
            min-height: 430px;
            padding-bottom: 32px;
          }
          .col-order-grid {
            grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
          }
        }
      `}</style>
    </div>
  );
}
