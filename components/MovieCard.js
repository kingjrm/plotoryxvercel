"use client";

import { useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { isComingSoon } from "@/config/tmdb";
import { triggerMacOpenTransition } from "@/lib/cineMotion";

export default function MovieCard({ item, rank }) {
  const router = useRouter();
  const hoverTimerRef = useRef(null);

  if (!item || !item.id) return null;

  const id = item.id;
  const title = item.title || item.name || "Unknown";
  const voteAverage =
    item.vote_average && item.vote_average > 0
      ? (Math.round(item.vote_average * 10) / 10).toFixed(1)
      : null;
  const releaseDate = item.release_date || item.first_air_date || "";
  const year = releaseDate ? releaseDate.substring(0, 4) : "";
  const type = item.media_type === "tv" || (!item.title && item.name) ? "tv" : "movie";
  const comingSoon = isComingSoon(item);

  // Prefer official portrait poster (shows title artwork); fallback to backdrop
  const hasPoster = Boolean(item.poster_path);
  const imagePath = item.poster_path
    ? `https://image.tmdb.org/t/p/w500${item.poster_path}`
    : item.backdrop_path
      ? `https://image.tmdb.org/t/p/w780${item.backdrop_path}`
      : "";
  const backdropSrc = item.backdrop_path
    ? `https://image.tmdb.org/t/p/w780${item.backdrop_path}`
    : imagePath;

  const href = `/details?id=${id}&type=${type}`;

  const handleMouseEnter = (e) => {
    if (
      typeof window === "undefined" ||
      !window.matchMedia("(hover: hover) and (pointer: fine)").matches
    ) {
      return;
    }
    const cardEl = e.currentTarget;
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = setTimeout(() => {
      const rect = cardEl.getBoundingClientRect();
      window.dispatchEvent(
        new CustomEvent("plotoryx:hover-card", {
          detail: {
            id,
            type,
            title,
            voteAverage,
            year,
            comingSoon,
            fallbackImg: backdropSrc,
            rect: {
              left: rect.left,
              top: rect.top,
              width: rect.width,
              height: rect.height,
            },
          },
        })
      );
    }, 450);
  };

  const handleMouseLeave = (e) => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    if (e.relatedTarget?.closest?.(".px-hover-preview")) return;
    window.dispatchEvent(new CustomEvent("plotoryx:hover-clear"));
  };

  const handleClick = (e) => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    triggerMacOpenTransition({
      event: e,
      element: e.currentTarget,
      href,
      router,
      imageSrc: backdropSrc || imagePath,
      title,
      subtitle: `${type === "movie" ? "Movie" : "TV Series"}${year ? ` · ${year}` : ""}`,
    });
  };

  return (
    <Link
      href={href}
      className="movie-card"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={handleClick}
    >
      <div className="movie-card-image">
        {rank && (
          <div className="card-rank-badge">
            <span className="card-rank-top">TOP</span>
            <span className="card-rank-num">{rank}</span>
          </div>
        )}
        {comingSoon && (
          <div className="card-coming-soon-badge">Coming Soon</div>
        )}
        {imagePath ? (
          <img loading="lazy" src={imagePath} alt={title} />
        ) : (
          <div className="no-poster">
            <ion-icon name="image-outline" style={{ fontSize: "2.2rem", color: "rgba(255,255,255,0.08)", marginBottom: "8px" }}></ion-icon>
            <div style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--text-secondary)", lineHeight: 1.3, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical" }}>
              {title}
            </div>
          </div>
        )}
        <div className="movie-card-gradient" />
        {!hasPoster && imagePath && (
          <div className="movie-card-inimage-title">{title}</div>
        )}
      </div>

      {/* Info below card */}
      <div className="movie-info">
        <div className="movie-title" title={title}>{title}</div>
        <div className="movie-meta">
          {voteAverage && (
            <span className="meta-rating">
              <ion-icon name="star"></ion-icon>{voteAverage}
            </span>
          )}
          {year && (
            <>
              {voteAverage && <span className="meta-dot"></span>}
              <span>{year}</span>
            </>
          )}
          {(voteAverage || year) && <span className="meta-dot"></span>}
          <span className="media-type">{type === "movie" ? "Movie" : "TV"}</span>
        </div>
      </div>
    </Link>
  );
}
