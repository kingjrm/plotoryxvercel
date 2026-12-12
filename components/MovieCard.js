"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { isComingSoon } from "@/config/tmdb";

export default function MovieCard({ item, rank }) {
  const router = useRouter();

  if (!item || !item.id) return null;

  const id = item.id;
  const title = item.title || item.name || "Unknown";
  const voteAverage = item.vote_average && item.vote_average > 0
    ? Math.round(item.vote_average * 10) / 10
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

  const href = `/details?id=${id}&type=${type}`;

  const handleClick = (e) => {
    e.preventDefault();
    const card = e.currentTarget;
    card.classList.add("card-clicking");
    const grid = card.closest(".movie-grid") || card.closest(".movie-slider");
    if (grid) {
      grid.querySelectorAll(".movie-card").forEach((other) => {
        if (other !== card) {
          other.style.opacity = "0.25";
          other.style.transform = "scale(0.96)";
          other.style.filter = "blur(1px)";
        }
      });
    }
    setTimeout(() => router.push(href), 220);
  };

  return (
    <Link href={href} className="movie-card" onClick={handleClick}>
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
