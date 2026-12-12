"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { fetchPreviewData, triggerMacOpenTransition } from "@/lib/cineMotion";

function computeFlipStyle(rect, stage) {
  if (!rect || typeof window === "undefined") return {};
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const targetW = Math.min(920, vw * 0.9);
  const targetH = Math.min(540, vh * 0.78);
  const sx = Math.max(0.08, rect.width / targetW);
  const sy = Math.max(0.08, rect.height / targetH);
  const dx = rect.left + rect.width / 2 - vw / 2;
  const dy = rect.top + rect.height / 2 - vh / 2;

  if (stage === "start") {
    return {
      width: `${targetW}px`,
      height: `${targetH}px`,
      transform: `translate3d(calc(-50% + ${dx}px), calc(-50% + ${dy}px), 0) scale(${sx}, ${sy})`,
      borderRadius: "12px",
      opacity: 0.95,
      transition: "none",
    };
  }
  if (stage === "expand") {
    return {
      width: `${targetW}px`,
      height: `${targetH}px`,
      transform: "translate3d(-50%, -50%, 0) scale(1, 1)",
      borderRadius: "20px",
      opacity: 1,
      transition:
        "transform 0.34s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.24s ease, border-radius 0.34s ease, box-shadow 0.34s ease",
    };
  }
  return {
    width: `${targetW}px`,
    height: `${targetH}px`,
    transform: "translate3d(-50%, -50%, 0) scale(1.04, 1.04)",
    borderRadius: "22px",
    opacity: 0,
    transition: "transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.22s ease",
  };
}

export default function MotionExperience() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams?.toString() || ""}`;

  // macOS Open-Document transition state
  const [macSheet, setMacSheet] = useState(null);
  const [macStage, setMacStage] = useState("start");
  const initialRouteRef = useRef(routeKey);
  const safetyTimerRef = useRef(null);
  const clearTimerRef = useRef(null);

  // Floating Hover Preview state (for portrait MovieCard items)
  const [hoverCard, setHoverCard] = useState(null);
  const [hoverVisible, setHoverVisible] = useState(false);
  const [previewInfo, setPreviewInfo] = useState(null);
  const [previewMuted, setPreviewMuted] = useState(true);
  const hoverRootRef = useRef(null);

  const dismissMacSheet = () => {
    setMacStage("fade");
    if (clearTimerRef.current) clearTimeout(clearTimerRef.current);
    clearTimerRef.current = setTimeout(() => {
      setMacSheet(null);
      setMacStage("start");
    }, 230);
  };

  useEffect(() => {
    const onMacOpen = (e) => {
      const detail = e.detail;
      if (!detail?.rect) return;
      if (safetyTimerRef.current) clearTimeout(safetyTimerRef.current);
      if (clearTimerRef.current) clearTimeout(clearTimerRef.current);

      initialRouteRef.current = routeKey;
      setHoverVisible(false);
      setHoverCard(null);
      setMacSheet(detail);
      setMacStage("start");

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setMacStage("expand");
        });
      });

      // Fallback safety dismiss if route change is instantaneous or unchanged
      safetyTimerRef.current = setTimeout(() => {
        dismissMacSheet();
      }, 900);
    };

    window.addEventListener("plotoryx:mac-open", onMacOpen);
    return () => {
      window.removeEventListener("plotoryx:mac-open", onMacOpen);
    };
  }, [routeKey]);

  // Dissolve macOS sheet once the destination route renders
  useEffect(() => {
    if (!macSheet) return;
    if (routeKey !== initialRouteRef.current && macStage === "expand") {
      if (safetyTimerRef.current) clearTimeout(safetyTimerRef.current);
      const t = setTimeout(() => dismissMacSheet(), 70);
      return () => clearTimeout(t);
    }
  }, [routeKey, macSheet, macStage]);

  // Hover preview listeners
  useEffect(() => {
    const onHoverEnter = (e) => {
      const detail = e.detail;
      if (!detail?.id || !detail?.rect) return;
      setPreviewMuted(true);
      setHoverCard(detail);
      setPreviewInfo(null);
      requestAnimationFrame(() => setHoverVisible(true));

      fetchPreviewData(detail.id, detail.type).then((data) => {
        if (data) {
          setPreviewInfo((prev) => ({ ...data, __forId: detail.id }));
        }
      });
    };

    const onHoverClear = () => {
      setHoverVisible(false);
      setTimeout(() => {
        setHoverCard(null);
        setPreviewInfo(null);
      }, 150);
    };

    const onScroll = () => {
      setHoverVisible(false);
      setHoverCard(null);
    };

    window.addEventListener("plotoryx:hover-card", onHoverEnter);
    window.addEventListener("plotoryx:hover-clear", onHoverClear);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("plotoryx:hover-card", onHoverEnter);
      window.removeEventListener("plotoryx:hover-clear", onHoverClear);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  // Compute clamped fixed coordinates for floating preview card
  let hoverPosStyle = null;
  if (hoverCard?.rect && typeof window !== "undefined") {
    const cardW = 324;
    const estH = 330;
    const r = hoverCard.rect;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rawLeft = r.left + r.width / 2 - cardW / 2;
    const left = Math.max(16, Math.min(vw - cardW - 16, rawLeft));
    const rawTop = r.top + r.height / 2 - estH / 2;
    const top = Math.max(76, Math.min(vh - estH - 16, rawTop));
    hoverPosStyle = {
      left: `${left}px`,
      top: `${top}px`,
      width: `${cardW}px`,
    };
  }

  const activePreview =
    previewInfo && hoverCard && previewInfo.__forId === hoverCard.id
      ? previewInfo
      : null;
  const trailerKey = activePreview?.trailerKey || "";
  const backdropUrl = activePreview?.backdrop || hoverCard?.fallbackImg || "";
  const logoUrl = activePreview?.logoUrl || "";

  return (
    <>
      {/* Floating Quick-Preview Card */}
      {hoverCard && hoverPosStyle && (
        <div
          ref={hoverRootRef}
          className={`px-hover-preview ${hoverVisible ? "visible" : ""}`}
          style={hoverPosStyle}
          onMouseLeave={() => window.dispatchEvent(new CustomEvent("plotoryx:hover-clear"))}
        >
          <div
            className="px-hp-stage"
            onClick={(e) =>
              triggerMacOpenTransition({
                event: e,
                element: e.currentTarget.closest(".px-hover-preview"),
                href: `/details?id=${hoverCard.id}&type=${hoverCard.type}`,
                router,
                imageSrc: backdropUrl || hoverCard.fallbackImg,
                title: hoverCard.title,
                logoUrl,
              })
            }
          >
            {backdropUrl && (
              <img
                src={backdropUrl}
                alt={hoverCard.title}
                className={`px-hp-bg ${!trailerKey ? "kenburns" : ""}`}
              />
            )}

            {trailerKey && (
              <iframe
                key={`${trailerKey}-${previewMuted ? "m" : "u"}`}
                src={`https://www.youtube.com/embed/${trailerKey}?autoplay=1&mute=${
                  previewMuted ? 1 : 0
                }&controls=0&loop=1&playlist=${trailerKey}&modestbranding=1&rel=0&playsinline=1`}
                title={`${hoverCard.title} preview`}
                className="px-hp-iframe"
                allow="autoplay; encrypted-media"
              />
            )}

            <div className="px-hp-scrim" />

            {trailerKey && (
              <span className="px-hp-badge">Preview</span>
            )}

            {trailerKey && (
              <button
                type="button"
                className="px-hp-mute"
                aria-label={previewMuted ? "Unmute preview" : "Mute preview"}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setPreviewMuted((m) => !m);
                }}
              >
                <ion-icon
                  name={previewMuted ? "volume-mute-outline" : "volume-high-outline"}
                ></ion-icon>
              </button>
            )}

            {logoUrl ? (
              <img src={logoUrl} alt={hoverCard.title} className="px-hp-logo" />
            ) : (
              <div className="px-hp-stage-title">{hoverCard.title}</div>
            )}
          </div>

          <div className="px-hp-body">
            <div className="px-hp-actions">
              {!hoverCard.comingSoon ? (
                <a
                  href={`/watch?id=${hoverCard.id}&type=${hoverCard.type}`}
                  className="px-hp-play"
                  onClick={(e) =>
                    triggerMacOpenTransition({
                      event: e,
                      element: e.currentTarget.closest(".px-hover-preview"),
                      href: `/watch?id=${hoverCard.id}&type=${hoverCard.type}`,
                      router,
                      imageSrc: backdropUrl || hoverCard.fallbackImg,
                      title: hoverCard.title,
                      logoUrl,
                    })
                  }
                >
                  <ion-icon name="play"></ion-icon>
                  <span>Play</span>
                </a>
              ) : (
                <span className="px-hp-soon-pill">Coming Soon</span>
              )}

              <a
                href={`/details?id=${hoverCard.id}&type=${hoverCard.type}`}
                className="px-hp-details"
                onClick={(e) =>
                  triggerMacOpenTransition({
                    event: e,
                    element: e.currentTarget.closest(".px-hover-preview"),
                    href: `/details?id=${hoverCard.id}&type=${hoverCard.type}`,
                    router,
                    imageSrc: backdropUrl || hoverCard.fallbackImg,
                    title: hoverCard.title,
                    logoUrl,
                  })
                }
              >
                <ion-icon name="information-circle-outline"></ion-icon>
                <span>Details</span>
              </a>
            </div>

            <div className="px-hp-meta">
              {(activePreview?.rating || hoverCard.voteAverage) && (
                <span className="px-hp-rating">
                  <ion-icon name="star"></ion-icon>
                  {activePreview?.rating || hoverCard.voteAverage}
                </span>
              )}
              {(activePreview?.year || hoverCard.year) && (
                <span>{activePreview?.year || hoverCard.year}</span>
              )}
              {activePreview?.runtime > 0 && <span>{activePreview.runtime}m</span>}
              {hoverCard.type === "tv" && activePreview?.seasons > 0 && (
                <span>
                  {activePreview.seasons}{" "}
                  {activePreview.seasons === 1 ? "Season" : "Seasons"}
                </span>
              )}
            </div>

            {activePreview?.genres?.length > 0 && (
              <div className="px-hp-genres">
                {activePreview.genres.join(" · ")}
              </div>
            )}

            {activePreview?.overview && (
              <p className="px-hp-desc">{activePreview.overview}</p>
            )}
          </div>
        </div>
      )}

      {/* macOS Document / Paper Sheet Open Transition */}
      {macSheet && (
        <div
          className={`mac-open-overlay stage-${macStage}`}
          aria-hidden="true"
        >
          <div className="mac-open-backdrop" />
          <div
            className="mac-open-sheet"
            style={computeFlipStyle(macSheet.rect, macStage)}
          >
            {macSheet.imageSrc && (
              <img
                src={macSheet.imageSrc}
                alt=""
                className="mac-open-sheet-img"
              />
            )}
            <div className="mac-open-sheet-scrim" />
            <div className="mac-open-sheet-sheen" />
            <div className="mac-open-sheet-content">
              {macSheet.logoUrl ? (
                <img
                  src={macSheet.logoUrl}
                  alt=""
                  className="mac-open-sheet-logo"
                />
              ) : (
                macSheet.title && (
                  <div className="mac-open-sheet-title">{macSheet.title}</div>
                )
              )}
              {macSheet.subtitle && (
                <div className="mac-open-sheet-sub">{macSheet.subtitle}</div>
              )}
            </div>
          </div>
        </div>
      )}

      <style jsx global>{`
        /* Floating Hover Preview */
        .px-hover-preview {
          position: fixed;
          z-index: 2600;
          border-radius: 16px;
          background: rgba(14, 14, 18, 0.96);
          border: 1px solid rgba(255, 255, 255, 0.14);
          box-shadow:
            0 28px 80px rgba(0, 0, 0, 0.88),
            0 0 0 1px rgba(255, 255, 255, 0.04);
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          overflow: hidden;
          opacity: 0;
          transform: scale(0.9);
          transform-origin: center center;
          transition:
            opacity 0.2s ease,
            transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
          pointer-events: auto;
        }
        .px-hover-preview.visible {
          opacity: 1;
          transform: scale(1);
        }
        .px-hp-stage {
          position: relative;
          width: 100%;
          aspect-ratio: 16 / 9;
          background: #0d0d11;
          overflow: hidden;
          cursor: pointer;
        }
        .px-hp-bg {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
        }
        .px-hp-bg.kenburns {
          animation: pxKenBurns 8s ease-out forwards;
        }
        @keyframes pxKenBurns {
          from { transform: scale(1); }
          to { transform: scale(1.1); }
        }
        .px-hp-iframe {
          position: absolute;
          inset: -8%;
          width: 116%;
          height: 116%;
          border: none;
          pointer-events: none;
        }
        .px-hp-scrim {
          position: absolute;
          inset: 0;
          background: linear-gradient(
            to top,
            rgba(14, 14, 18, 0.95) 0%,
            rgba(14, 14, 18, 0.18) 55%,
            transparent 100%
          );
          pointer-events: none;
        }
        .px-hp-badge {
          position: absolute;
          top: 9px;
          left: 9px;
          z-index: 4;
          padding: 2px 8px;
          border-radius: 99px;
          background: rgba(10, 10, 14, 0.72);
          border: 1px solid rgba(255, 255, 255, 0.14);
          color: rgba(255, 255, 255, 0.85);
          font-size: 0.62rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.06em;
        }
        .px-hp-mute {
          position: absolute;
          right: 9px;
          bottom: 9px;
          z-index: 5;
          width: 28px;
          height: 28px;
          border-radius: 50%;
          background: rgba(14, 14, 18, 0.78);
          border: 1px solid rgba(255, 255, 255, 0.22);
          color: #ffffff;
          font-size: 0.85rem;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: background 0.15s ease, transform 0.15s ease;
        }
        .px-hp-mute:hover {
          background: rgba(255, 255, 255, 0.2);
          transform: scale(1.06);
        }
        .px-hp-logo {
          position: absolute;
          left: 12px;
          bottom: 10px;
          z-index: 4;
          max-height: 36px;
          max-width: 65%;
          width: auto;
          object-fit: contain;
          object-position: left bottom;
          filter: drop-shadow(0 3px 10px rgba(0, 0, 0, 0.9));
          pointer-events: none;
        }
        .px-hp-stage-title {
          position: absolute;
          left: 12px;
          right: 44px;
          bottom: 10px;
          z-index: 4;
          font-size: 0.96rem;
          font-weight: 800;
          color: #ffffff;
          text-shadow: 0 2px 10px rgba(0, 0, 0, 0.9);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          pointer-events: none;
        }
        .px-hp-body {
          padding: 12px 14px 14px;
        }
        .px-hp-actions {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 10px;
        }
        .px-hp-play {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 6px 14px;
          border-radius: 99px;
          background: #ffffff;
          color: #0b0b0e;
          font-size: 0.78rem;
          font-weight: 700;
          text-decoration: none;
          transition: background 0.15s ease, transform 0.15s ease;
        }
        .px-hp-play:hover {
          background: rgba(255, 255, 255, 0.9);
          transform: translateY(-1px);
        }
        .px-hp-details {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 6px 12px;
          border-radius: 99px;
          background: rgba(255, 255, 255, 0.08);
          border: 1px solid rgba(255, 255, 255, 0.12);
          color: #ffffff;
          font-size: 0.76rem;
          font-weight: 600;
          text-decoration: none;
          transition: background 0.15s ease;
        }
        .px-hp-details:hover {
          background: rgba(255, 255, 255, 0.16);
        }
        .px-hp-soon-pill {
          padding: 5px 11px;
          border-radius: 99px;
          background: rgba(245, 197, 24, 0.16);
          border: 1px solid rgba(245, 197, 24, 0.4);
          color: #ffd659;
          font-size: 0.72rem;
          font-weight: 700;
        }
        .px-hp-meta {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 0.74rem;
          font-weight: 600;
          color: rgba(255, 255, 255, 0.72);
          margin-bottom: 4px;
        }
        .px-hp-rating {
          display: inline-flex;
          align-items: center;
          gap: 3px;
          color: #ffb12a;
        }
        .px-hp-genres {
          font-size: 0.71rem;
          color: rgba(255, 255, 255, 0.48);
          margin-bottom: 6px;
        }
        .px-hp-desc {
          margin: 0;
          font-size: 0.73rem;
          line-height: 1.45;
          color: rgba(255, 255, 255, 0.65);
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }

        /* macOS Open-Document Sheet Transition */
        .mac-open-overlay {
          position: fixed;
          inset: 0;
          z-index: 9998;
          pointer-events: none;
        }
        .mac-open-backdrop {
          position: absolute;
          inset: 0;
          background: rgba(6, 6, 9, 0.72);
          backdrop-filter: blur(14px);
          -webkit-backdrop-filter: blur(14px);
          opacity: 0;
          transition: opacity 0.28s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .mac-open-overlay.stage-expand .mac-open-backdrop {
          opacity: 1;
        }
        .mac-open-overlay.stage-fade .mac-open-backdrop {
          opacity: 0;
          transition: opacity 0.22s ease;
        }
        .mac-open-sheet {
          position: fixed;
          left: 50%;
          top: 50%;
          background: #141418;
          border: 1px solid rgba(255, 255, 255, 0.18);
          box-shadow:
            0 44px 120px rgba(0, 0, 0, 0.9),
            0 0 0 1px rgba(255, 255, 255, 0.08);
          overflow: hidden;
          transform-origin: center center;
          will-change: transform, opacity;
        }
        .mac-open-sheet-img {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          opacity: 0.85;
        }
        .mac-open-sheet-scrim {
          position: absolute;
          inset: 0;
          background:
            linear-gradient(to top, rgba(10, 10, 14, 0.94) 0%, rgba(10, 10, 14, 0.35) 60%, rgba(10, 10, 14, 0.15) 100%);
        }
        .mac-open-sheet-sheen {
          position: absolute;
          inset: 0;
          background: linear-gradient(
            135deg,
            rgba(255, 255, 255, 0.14) 0%,
            rgba(255, 255, 255, 0) 45%
          );
          pointer-events: none;
        }
        .mac-open-sheet-content {
          position: absolute;
          left: 32px;
          right: 32px;
          bottom: 28px;
          z-index: 3;
          opacity: 0;
          transform: translateY(10px);
          transition: opacity 0.22s ease 0.1s, transform 0.26s cubic-bezier(0.22, 1, 0.36, 1) 0.1s;
        }
        .mac-open-overlay.stage-expand .mac-open-sheet-content {
          opacity: 1;
          transform: translateY(0);
        }
        .mac-open-sheet-logo {
          max-height: 64px;
          max-width: 320px;
          width: auto;
          object-fit: contain;
          object-position: left bottom;
          filter: drop-shadow(0 6px 18px rgba(0, 0, 0, 0.85));
          margin-bottom: 6px;
        }
        .mac-open-sheet-title {
          font-size: 1.75rem;
          font-weight: 800;
          color: #ffffff;
          line-height: 1.15;
          text-shadow: 0 4px 16px rgba(0, 0, 0, 0.85);
          margin-bottom: 4px;
        }
        .mac-open-sheet-sub {
          font-size: 0.84rem;
          font-weight: 600;
          color: rgba(255, 255, 255, 0.68);
        }
      `}</style>
    </>
  );
}
