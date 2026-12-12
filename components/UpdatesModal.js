"use client";

import { useEffect, useState } from "react";

/**
 * Bump this version string whenever new updates are shipped so returning
 * visitors see the popup once for the new release.
 */
const UPDATE_VERSION = "2026-12-12-v2";
const STORAGE_KEY = "plotoryx_updates_seen";

const UPDATES = [
  {
    icon: "play-circle-outline",
    accent: "#e50914",
    accentBg: "rgba(229, 9, 20, 0.14)",
    accentBorder: "rgba(229, 9, 20, 0.3)",
    badge: "Fixed",
    title: "Streaming Servers Upgraded",
    description:
      "VidLink.pro is now first by default, broken servers were disabled, and 5 working backup servers (VidFast, VidRock, VidNest, EmbedMaster, VidSrc.su) were added.",
    featured: true,
  },
  {
    icon: "film-outline",
    accent: "#2ec4b6",
    accentBg: "rgba(46, 196, 182, 0.12)",
    accentBorder: "rgba(46, 196, 182, 0.25)",
    badge: "New",
    title: "Redesigned Movies, Shows & Trending",
    description:
      "Enjoy spotlight banners with official movie title logos, quick category & rating filters, and poster cards showing titles at a glance.",
  },
  {
    icon: "people-outline",
    accent: "#f5c518",
    accentBg: "rgba(245, 197, 24, 0.12)",
    accentBorder: "rgba(245, 197, 24, 0.25)",
    title: "Richer Details, Cast Pages & Coming Soon",
    description:
      "Movie pages now include Trailers & Extras, Cast & Crew profiles with full filmographies, Photos (Stills & Posters), More Like This, and Coming Soon tags.",
  },
  {
    icon: "sparkles-outline",
    accent: "#3b82f6",
    accentBg: "rgba(59, 130, 246, 0.12)",
    accentBorder: "rgba(59, 130, 246, 0.25)",
    title: "TOP 10 Daily Row & Smarter Search",
    description:
      "Check out the daily TOP 10 on Home, smoother scroll animations, instant footer policy popups, and a redesigned search bar with popular picks.",
  },
];

export default function UpdatesModal() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let timer;
    try {
      const seenVersion = localStorage.getItem(STORAGE_KEY);
      if (seenVersion !== UPDATE_VERSION) {
        // Small delay so the underlying page paints smoothly before showing the modal
        timer = setTimeout(() => setOpen(true), 350);
      }
    } catch {
      // Ignore storage access errors in restricted browsing contexts
    }
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, []);

  const dismiss = () => {
    setOpen(false);
    try {
      localStorage.setItem(STORAGE_KEY, UPDATE_VERSION);
    } catch {
      // Ignore storage write errors
    }
  };

  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e) => {
      if (e.key === "Escape") dismiss();
    };
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="updates-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="updatesModalTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div className="updates-modal">
        <div className="updates-glow" aria-hidden="true" />

        {/* Header */}
        <div className="updates-header">
          <div className="updates-meta">
            <span className="updates-pill">
              <span className="updates-pill-dot" />
              What&apos;s New
            </span>
            <span className="updates-date">December 2026</span>
          </div>
          <button
            type="button"
            className="updates-close"
            onClick={dismiss}
            aria-label="Close updates"
          >
            <ion-icon name="close-outline"></ion-icon>
          </button>
        </div>

        {/* Title */}
        <div className="updates-intro">
          <h2 id="updatesModalTitle" className="updates-title">
            Plotoryx Updates
          </h2>
          <p className="updates-subtitle">
            Here is what we fixed and improved to make watching easier.
          </p>
        </div>

        {/* Update items */}
        <div className="updates-list">
          {UPDATES.map((item) => (
            <div
              key={item.title}
              className={`update-card ${item.featured ? "featured" : ""}`}
            >
              <div
                className="update-icon"
                style={{
                  color: item.accent,
                  background: item.accentBg,
                  borderColor: item.accentBorder,
                }}
              >
                <ion-icon name={item.icon}></ion-icon>
              </div>
              <div className="update-content">
                <div className="update-title-row">
                  <h3 className="update-item-title">{item.title}</h3>
                  {item.badge && (
                    <span className="update-badge">{item.badge}</span>
                  )}
                </div>
                <p className="update-item-desc">{item.description}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Footer CTA */}
        <div className="updates-footer">
          <div className="updates-tip">
            <ion-icon name="swap-horizontal-outline"></ion-icon>
            <span>If a stream won&apos;t load, switch servers above the player.</span>
          </div>
          <button type="button" className="updates-cta" onClick={dismiss}>
            <span>Got it, Let&apos;s Watch</span>
            <ion-icon name="arrow-forward-outline"></ion-icon>
          </button>
        </div>
      </div>

      <style jsx>{`
        .updates-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.78);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          z-index: 9999;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          animation: updatesFadeIn 0.22s ease;
        }
        @keyframes updatesFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .updates-modal {
          position: relative;
          width: 100%;
          max-width: 560px;
          max-height: 88vh;
          background: #0d0d0f;
          border: 1px solid rgba(255, 255, 255, 0.09);
          border-radius: 20px;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          box-shadow:
            0 32px 90px rgba(0, 0, 0, 0.8),
            0 0 0 1px rgba(255, 255, 255, 0.04);
          animation: updatesSlideUp 0.3s cubic-bezier(0.22, 1, 0.36, 1);
        }
        @keyframes updatesSlideUp {
          from {
            opacity: 0;
            transform: translateY(24px) scale(0.97);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        .updates-glow {
          position: absolute;
          top: -80px;
          left: 50%;
          transform: translateX(-50%);
          width: 420px;
          height: 180px;
          background: radial-gradient(
            ellipse at center,
            rgba(229, 9, 20, 0.2) 0%,
            rgba(229, 9, 20, 0.05) 45%,
            transparent 72%
          );
          pointer-events: none;
        }
        .updates-header {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 20px 22px 0;
          flex-shrink: 0;
        }
        .updates-meta {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .updates-pill {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 5px 12px;
          border-radius: 99px;
          background: rgba(229, 9, 20, 0.14);
          border: 1px solid rgba(229, 9, 20, 0.32);
          color: #ff4d57;
          font-size: 0.72rem;
          font-weight: 700;
          letter-spacing: 0.06em;
          text-transform: uppercase;
        }
        .updates-pill-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #e50914;
          box-shadow: 0 0 8px rgba(229, 9, 20, 0.9);
        }
        .updates-date {
          font-size: 0.78rem;
          font-weight: 500;
          color: rgba(255, 255, 255, 0.42);
        }
        .updates-close {
          width: 34px;
          height: 34px;
          border-radius: 50%;
          border: 1px solid rgba(255, 255, 255, 0.1);
          background: rgba(255, 255, 255, 0.05);
          color: rgba(255, 255, 255, 0.65);
          font-size: 1.2rem;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .updates-close:hover {
          background: rgba(255, 255, 255, 0.12);
          color: #ffffff;
        }
        .updates-intro {
          position: relative;
          padding: 16px 22px 18px;
          flex-shrink: 0;
        }
        .updates-title {
          margin: 0 0 6px;
          font-size: 1.5rem;
          font-weight: 800;
          letter-spacing: -0.02em;
          color: #ffffff;
        }
        .updates-subtitle {
          margin: 0;
          font-size: 0.88rem;
          line-height: 1.5;
          color: rgba(255, 255, 255, 0.56);
        }
        .updates-list {
          position: relative;
          padding: 0 22px 18px;
          display: flex;
          flex-direction: column;
          gap: 10px;
          overflow-y: auto;
          scrollbar-width: thin;
          scrollbar-color: rgba(255, 255, 255, 0.12) transparent;
        }
        .updates-list::-webkit-scrollbar {
          width: 5px;
        }
        .updates-list::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.12);
          border-radius: 99px;
        }
        .update-card {
          display: flex;
          align-items: flex-start;
          gap: 14px;
          padding: 13px 14px;
          border-radius: 14px;
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.06);
          transition: background 0.18s ease, border-color 0.18s ease;
        }
        .update-card.featured {
          background: linear-gradient(
            135deg,
            rgba(229, 9, 20, 0.09) 0%,
            rgba(255, 255, 255, 0.03) 100%
          );
          border-color: rgba(229, 9, 20, 0.24);
        }
        .update-card:hover {
          background: rgba(255, 255, 255, 0.05);
          border-color: rgba(255, 255, 255, 0.11);
        }
        .update-card.featured:hover {
          border-color: rgba(229, 9, 20, 0.36);
        }
        .update-icon {
          width: 38px;
          height: 38px;
          border-radius: 10px;
          border: 1px solid;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.2rem;
          flex-shrink: 0;
          margin-top: 1px;
        }
        .update-content {
          flex: 1;
          min-width: 0;
        }
        .update-title-row {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
          margin-bottom: 4px;
        }
        .update-item-title {
          margin: 0;
          font-size: 0.92rem;
          font-weight: 700;
          color: #ffffff;
        }
        .update-badge {
          padding: 2px 8px;
          border-radius: 99px;
          background: rgba(229, 9, 20, 0.18);
          border: 1px solid rgba(229, 9, 20, 0.35);
          color: #ff6b73;
          font-size: 0.66rem;
          font-weight: 700;
          letter-spacing: 0.04em;
          text-transform: uppercase;
        }
        .update-item-desc {
          margin: 0;
          font-size: 0.82rem;
          line-height: 1.55;
          color: rgba(255, 255, 255, 0.62);
        }
        .updates-footer {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
          padding: 15px 22px 18px;
          border-top: 1px solid rgba(255, 255, 255, 0.07);
          background: rgba(255, 255, 255, 0.02);
          flex-shrink: 0;
        }
        .updates-tip {
          display: flex;
          align-items: center;
          gap: 7px;
          font-size: 0.76rem;
          line-height: 1.4;
          color: rgba(255, 255, 255, 0.45);
        }
        .updates-tip ion-icon {
          font-size: 1rem;
          color: rgba(255, 255, 255, 0.55);
          flex-shrink: 0;
        }
        .updates-cta {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          padding: 10px 18px;
          border-radius: 99px;
          border: none;
          background: #e50914;
          color: #ffffff;
          font-family: inherit;
          font-size: 0.84rem;
          font-weight: 700;
          cursor: pointer;
          white-space: nowrap;
          flex-shrink: 0;
          box-shadow: 0 8px 22px rgba(229, 9, 20, 0.32);
          transition: transform 0.15s ease, background 0.15s ease, box-shadow 0.15s ease;
        }
        .updates-cta:hover {
          background: #f40612;
          transform: translateY(-1px);
          box-shadow: 0 10px 26px rgba(229, 9, 20, 0.42);
        }
        .updates-cta:active {
          transform: translateY(0);
        }
        @media (max-width: 560px) {
          .updates-overlay {
            align-items: flex-end;
            padding: 0;
          }
          .updates-modal {
            max-height: 90vh;
            border-radius: 20px 20px 0 0;
          }
          .updates-header {
            padding: 18px 18px 0;
          }
          .updates-intro {
            padding: 14px 18px 14px;
          }
          .updates-title {
            font-size: 1.32rem;
          }
          .updates-list {
            padding: 0 18px 14px;
          }
          .updates-footer {
            flex-direction: column;
            align-items: stretch;
            padding: 14px 18px 20px;
          }
          .updates-cta {
            width: 100%;
            padding: 12px 18px;
          }
        }
      `}</style>
    </div>
  );
}
