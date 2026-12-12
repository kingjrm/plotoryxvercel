"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  fetchPreviewData,
  getCachedPreview,
  triggerMacOpenTransition,
} from "@/lib/cineMotion";

export default function ShowcaseLandscapeCard({
  id,
  type = "movie",
  href,
  title,
  imageSrc,
  logoUrl = "",
  topLeftBadge = "",
  topLeftCircle = false,
  topRightBadge = "",
  progress = null,
  subtitle = "",
  className = "",
  enablePreview = true,
}) {
  const router = useRouter();
  const hoverTimerRef = useRef(null);
  const [hovering, setHovering] = useState(false);
  const [muted, setMuted] = useState(true);
  const [previewData, setPreviewData] = useState(() => getCachedPreview(id, type));

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    };
  }, []);

  const resolvedLogo = logoUrl || previewData?.logoUrl || "";
  const trailerKey = previewData?.trailerKey || "";

  const handleMouseEnter = () => {
    if (!enablePreview || !id) return;
    if (
      typeof window === "undefined" ||
      !window.matchMedia("(hover: hover) and (pointer: fine)").matches
    ) {
      return;
    }
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = setTimeout(() => {
      setHovering(true);
      setMuted(true);
      if (!previewData) {
        fetchPreviewData(id, type).then((data) => {
          if (data) setPreviewData(data);
        });
      }
    }, 380);
  };

  const handleMouseLeave = () => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    setHovering(false);
    setMuted(true);
  };

  const handleClick = (e) => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    setHovering(false);
    triggerMacOpenTransition({
      event: e,
      element: e.currentTarget,
      href,
      router,
      imageSrc,
      title,
      logoUrl: resolvedLogo,
      subtitle,
    });
  };

  return (
    <Link
      href={href}
      className={`home-landscape-card ${hovering ? "is-previewing" : ""} ${className}`.trim()}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={handleClick}
    >
      {imageSrc ? (
        <img
          loading="lazy"
          src={imageSrc}
          alt={title}
          className={hovering && !trailerKey ? "preview-kenburns" : ""}
        />
      ) : (
        <div className="home-card-empty">
          <ion-icon name="film-outline"></ion-icon>
        </div>
      )}

      {hovering && trailerKey && (
        <div className="home-card-video-wrap" aria-hidden="true">
          <iframe
            key={`${trailerKey}-${muted ? "m" : "u"}`}
            src={`https://www.youtube.com/embed/${trailerKey}?autoplay=1&mute=${
              muted ? 1 : 0
            }&controls=0&loop=1&playlist=${trailerKey}&modestbranding=1&rel=0&playsinline=1`}
            title={`${title} preview`}
            allow="autoplay; encrypted-media"
          />
        </div>
      )}

      <div className="home-landscape-scrim" />

      {topLeftBadge && (
        <span className={topLeftCircle ? "col-order-num" : "home-soon-date-pill"}>
          {topLeftBadge}
        </span>
      )}

      {topRightBadge && <span className="col-order-soon">{topRightBadge}</span>}

      {hovering && trailerKey && (
        <button
          type="button"
          className="home-card-mute-btn"
          aria-label={muted ? "Unmute preview" : "Mute preview"}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setMuted((m) => !m);
          }}
        >
          <ion-icon name={muted ? "volume-mute-outline" : "volume-high-outline"}></ion-icon>
        </button>
      )}

      {resolvedLogo ? (
        <img
          loading="lazy"
          src={resolvedLogo}
          alt={title}
          className="home-landscape-logo"
        />
      ) : (
        <div className="home-landscape-label">{title}</div>
      )}

      {typeof progress === "number" && (
        <div className="cw-progress-track">
          <div className="cw-progress-fill" style={{ width: `${progress}%` }} />
        </div>
      )}
    </Link>
  );
}
