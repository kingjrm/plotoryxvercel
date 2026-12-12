"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import MovieCard from "@/components/MovieCard";
import { formatReleaseDate, formatShortDate, getTmdbLogoUrl, isComingSoon } from "@/config/tmdb";

export default function HomePageClient({
  trending,
  popularMovies,
  topTv,
  topOneDetails,
  heroMetaById = {},
  newInTheaters = [],
  comingSoonMovies = [],
  genreCards = [],
  franchiseCards = [],
}) {
  const router = useRouter();
  // Carousel State
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isCarouselPaused, setIsCarouselPaused] = useState(false);
  const carouselTimer = useRef(null);
  const heroRef = useRef(null);
  const progressBarRef = useRef(null);

  // Trailer Modal State (for TOP 1 spotlight card)
  const [trailerOpen, setTrailerOpen] = useState(false);

  // Continue Watching State
  const [continueWatchingList, setContinueWatchingList] = useState([]);

  // Surprise Me State
  const [rouletteType, setRouletteType] = useState("movie");
  const [rouletteGenres, setRouletteGenres] = useState([]);
  const [rouletteRating, setRouletteRating] = useState("");
  const [rouletteLang, setRouletteLang] = useState("");
  const [shuffleOpen, setShuffleOpen] = useState(false); // FAB modal open
  const [rouletteActive, setRouletteActive] = useState(false);
  const [shuffling, setShuffling] = useState(false);
  const [shuffleWinner, setShuffleWinner] = useState(null);
  const [shuffleTempItem, setShuffleTempItem] = useState(null);
  const [shuffleLoading, setShuffleLoading] = useState(false);

  const ALL_GENRES = [
    { id: "28",    label: "Action" },
    { id: "35",    label: "Comedy" },
    { id: "18",    label: "Drama" },
    { id: "27",    label: "Horror" },
    { id: "878",   label: "Sci-Fi" },
    { id: "53",    label: "Thriller" },
    { id: "10749",label: "Romance" },
    { id: "16",    label: "Animation" },
    { id: "80",    label: "Crime" },
    { id: "12",    label: "Adventure" },
    { id: "14",    label: "Fantasy" },
    { id: "9648",  label: "Mystery" },
    { id: "10751",label: "Family" },
    { id: "36",    label: "History" },
  ];

  const toggleGenreChip = (id) => {
    setRouletteGenres(prev =>
      prev.includes(id) ? prev.filter(g => g !== id) : [...prev, id]
    );
  };

  const heroes = trending?.results?.slice(0, 5) || [];
  const topTen = trending?.results?.slice(0, 10) || [];

  // Extract Top #1 spotlight metadata (logo, cast, trailer)
  const topOneLogoUrl = getTmdbLogoUrl(topOneDetails?.images, "w500");
  const topOneCast = (topOneDetails?.credits?.cast || [])
    .slice(0, 4)
    .map((c) => c.name)
    .join(", ");
  const topOneTrailerKey =
    (topOneDetails?.videos?.results || []).find(
      (v) => v.site === "YouTube" && (v.type === "Trailer" || v.type === "Teaser")
    )?.key || "";

  // Initialize Continue Watching from localStorage
  useEffect(() => {
    const list = JSON.parse(localStorage.getItem("continueWatching")) || [];
    setContinueWatchingList(list);
  }, []);

  // Scroll-driven progress bar + subtle hero parallax (no React re-renders during scroll)
  useEffect(() => {
    let rafId = null;

    const updateScrollEffects = () => {
      rafId = null;
      const scrollY = window.scrollY || 0;
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      const progress = docHeight > 0 ? Math.min(1, Math.max(0, scrollY / docHeight)) : 0;

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${progress})`;
      }

      if (heroRef.current) {
        const heroHeight = heroRef.current.offsetHeight || 600;
        const heroRatio = Math.min(1, Math.max(0, scrollY / heroHeight));
        heroRef.current.style.setProperty("--hero-scroll", heroRatio.toFixed(4));
      }
    };

    const onScroll = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(updateScrollEffects);
      }
    };

    updateScrollEffects();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  // IntersectionObserver for modern section scroll reveals
  useEffect(() => {
    const sections = Array.from(document.querySelectorAll(".reveal-section"));
    if (sections.length === 0) return;

    if (!("IntersectionObserver" in window)) {
      sections.forEach((el) => el.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.02, rootMargin: "0px 0px -20px 0px" }
    );

    sections.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.95) {
        el.classList.add("is-visible");
      } else {
        observer.observe(el);
      }
    });
    return () => observer.disconnect();
  }, [continueWatchingList.length]);

  // Carousel timer
  useEffect(() => {
    if (heroes.length === 0 || isCarouselPaused) return;
    carouselTimer.current = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % heroes.length);
    }, 6000);

    return () => clearInterval(carouselTimer.current);
  }, [heroes.length, isCarouselPaused]);

  const goToSlide = (idx) => {
    setCurrentSlide(idx);
    clearInterval(carouselTimer.current);
    if (!isCarouselPaused && heroes.length > 0) {
      carouselTimer.current = setInterval(() => {
        setCurrentSlide((prev) => (prev + 1) % heroes.length);
      }, 6000);
    }
  };

  // Horizontal sliders scroll controls
  const handleScrollLeft = (e) => {
    const slider = e.currentTarget.parentNode.querySelector(".movie-slider");
    if (slider) {
      slider.scrollBy({ left: -600, behavior: "smooth" });
    }
  };

  const handleScrollRight = (e) => {
    const slider = e.currentTarget.parentNode.querySelector(".movie-slider");
    if (slider) {
      slider.scrollBy({ left: 600, behavior: "smooth" });
    }
  };

  // Surprise Me Logic
  const triggerRoulette = async () => {
    setShuffleLoading(true);
    const type = rouletteType || "movie";

    // Map movie genre IDs to TV equivalents where needed
    let genres = [...rouletteGenres];
    if (type === "tv") {
      genres = genres.map(g => {
        if (g === "28" || g === "12") return "10759";
        if (g === "878") return "10765";
        return g;
      });
    }
    const genreParam = genres.join(",");

    const randomPage = Math.floor(Math.random() * 10) + 1;
    let apiPath = `/api/discover?type=${type}&page=${randomPage}`;
    if (genreParam) apiPath += `&genre=${genreParam}`;
    if (rouletteRating) apiPath += `&min_rating=${rouletteRating}`;
    if (rouletteLang) apiPath += `&language=${rouletteLang}`;

    try {
      const res = await fetch(apiPath);
      if (!res.ok) throw new Error("API error");
      const data = await res.json();
      const results = data.results || [];

      if (results.length > 0) {
        // Prepare container & winner
        const winner = results[Math.floor(Math.random() * results.length)];
        setShuffleWinner(winner);
        setShuffleTempItem(results[0]);
        setRouletteActive(true);
        setShuffling(true);

        document.body.style.overflow = "hidden";

        // Shuffle animation
        let cycleIndex = 0;
        const totalFastCycles = 12;
        const cycleDelay = 100;

        function runCycle() {
          if (cycleIndex < totalFastCycles) {
            const tempItem = results[Math.floor(Math.random() * results.length)];
            setShuffleTempItem(tempItem);
            cycleIndex++;
            setTimeout(runCycle, cycleDelay);
          } else if (cycleIndex === totalFastCycles) {
            const tempItem = results[Math.floor(Math.random() * results.length)];
            setShuffleTempItem(tempItem);
            cycleIndex++;
            setTimeout(runCycle, 150);
          } else if (cycleIndex === totalFastCycles + 1) {
            const tempItem = results[Math.floor(Math.random() * results.length)];
            setShuffleTempItem(tempItem);
            cycleIndex++;
            setTimeout(runCycle, 250);
          } else if (cycleIndex === totalFastCycles + 2) {
            const tempItem = results[Math.floor(Math.random() * results.length)];
            setShuffleTempItem(tempItem);
            cycleIndex++;
            setTimeout(runCycle, 400);
          } else {
            // Finalize
            setShuffleTempItem(winner);
            setShuffling(false);
          }
        }

        setTimeout(runCycle, cycleDelay);
      } else {
        alert("No titles found for the selected filters. Try another genre!");
      }
    } catch (e) {
      console.error(e);
      alert("Roulette failed. Please try again!");
    } finally {
      setShuffleLoading(false);
    }
  };

  const closeRoulette = () => {
    setRouletteActive(false);
    setShuffleWinner(null);
    setShuffleTempItem(null);
    document.body.style.overflow = "";
  };

  // Listen for escape key on roulette & trailer modals
  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === "Escape") {
        if (trailerOpen) setTrailerOpen(false);
        else if (rouletteActive) closeRoulette();
      }
    };
    document.addEventListener("keydown", handleEsc);
    return () => document.removeEventListener("keydown", handleEsc);
  }, [rouletteActive, trailerOpen]);

  useEffect(() => {
    if (!trailerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [trailerOpen]);

  const handleTopCardNavigate = (e, href) => {
    e.preventDefault();
    const card = e.currentTarget;
    card.classList.add("card-clicking");
    const slider = card.closest(".movie-slider");
    if (slider) {
      slider.querySelectorAll(".movie-card, .top10-card").forEach((other) => {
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
    <>
      {/* Scroll progress indicator */}
      <div className="scroll-progress-track" aria-hidden="true">
        <div className="scroll-progress-bar" ref={progressBarRef} />
      </div>

      {/* Hero Section */}
      <div className="hero" ref={heroRef}>
        <div className="carousel-container">
          {heroes.map((item, index) => {
            const itemBg = item.backdrop_path
              ? `https://image.tmdb.org/t/p/original${item.backdrop_path}`
              : "/assets/images/hero-fallback.jpg";
            const itemTitle = item.title || item.name || "Untitled";
            const itemOverview = item.overview || "No description available.";
            const itemRating = item.vote_average ? (Math.round(item.vote_average * 10) / 10).toFixed(1) : "";
            const itemDate = item.release_date || item.first_air_date || "";
            const itemYear = itemDate ? itemDate.substring(0, 4) : "";
            const itemType = item.media_type || (item.title ? "movie" : "tv");
            const heroMeta = heroMetaById[item.id] || {};
            const heroLogoUrl = heroMeta.logoUrl || "";
            const heroGenres = heroMeta.genres || [];
            const heroComingSoon = isComingSoon(item);

            return (
              <div
                key={item.id}
                className={`hero-slide ${index === currentSlide ? "active" : ""}`}
                style={{ backgroundImage: `url('${itemBg}')` }}
              >
                {/* Bottom-left content overlay */}
                <div className="hero-slide-overlay" />
                <div className="hero-content-bottom">
                  {heroLogoUrl ? (
                    <img
                      src={heroLogoUrl}
                      alt={itemTitle}
                      className="hero-title-logo"
                    />
                  ) : (
                    <h1 className="hero-title-bebas">{itemTitle}</h1>
                  )}

                  <div className="hero-rank-row">
                    <span className="hero-top10-badge">
                      <span className="hero-top10-top">TOP</span>
                      <span className="hero-top10-num">10</span>
                    </span>
                    <span className="hero-rank-text">
                      #{index + 1} in {itemType === "movie" ? "movies" : "TV shows"}
                    </span>
                    {heroComingSoon && (
                      <span className="spotlight-coming-soon-pill">
                        Coming Soon{itemDate ? ` · ${formatReleaseDate(itemDate)}` : ""}
                      </span>
                    )}
                  </div>

                  <div className="hero-meta-info">
                    {itemRating && (
                      <span className="rating">
                        <ion-icon name="star"></ion-icon> {itemRating}
                      </span>
                    )}
                    {itemYear && <span className="year">{itemYear}</span>}
                    <span className="type">{itemType === "movie" ? "Movie" : "TV Series"}</span>
                    {heroGenres.map((genreName) => (
                      <span key={genreName} className="hero-genre-item">
                        {genreName}
                      </span>
                    ))}
                  </div>

                  <p className="hero-desc">{itemOverview}</p>

                  <div className="hero-actions">
                    <Link href={`/watch?id=${item.id}&type=${itemType}`} className="btn netflix-btn-play">
                      <ion-icon name="play" style={{ fontSize: "1.15rem" }}></ion-icon> Play
                    </Link>
                    <Link href={`/details?id=${item.id}&type=${itemType}`} className="btn netflix-btn-info">
                      <ion-icon name="information-circle-outline" style={{ fontSize: "1.2rem" }}></ion-icon> More info
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="carousel-indicators">
          {heroes.map((item, index) => (
            <button
              key={item.id}
              className={`carousel-dot ${index === currentSlide ? "active" : ""}`}
              onClick={() => goToSlide(index)}
              aria-label={`Slide ${index + 1}`}
            ></button>
          ))}
          <button
            type="button"
            className="carousel-pause-btn"
            onClick={() => setIsCarouselPaused((p) => !p)}
            aria-label={isCarouselPaused ? "Play hero carousel" : "Pause hero carousel"}
            title={isCarouselPaused ? "Resume" : "Pause"}
          >
            <ion-icon name={isCarouselPaused ? "play" : "pause"}></ion-icon>
          </button>
        </div>
      </div>

      {/* Continue Watching Section */}
      {continueWatchingList.length > 0 && (
        <section className="container reveal-section" id="continueWatchingSection" style={{ paddingTop: "10px" }}>
          <div className="section-heading">
            <h2 className="section-title">Continue Watching</h2>
            <p className="section-subtitle">Pick up where you left off</p>
          </div>
          <div className="movie-slider-wrapper">
            <button className="slider-btn prev" aria-label="Slide Left" onClick={handleScrollLeft}>
              <ion-icon name="chevron-back-outline"></ion-icon>
            </button>
            <div className="movie-slider" id="continueWatchingGrid">
              {continueWatchingList.map((item) => {
                const isTV = item.type === "tv";
                const episodeInfo = isTV ? `S${item.season} Ep${item.episode}` : "Movie";
                const link = `/watch?id=${item.id}&type=${item.type}` + (isTV ? `&season=${item.season}&episode=${item.episode}` : "");
                const cardImgSrc = item.backdrop || item.poster || "";
                const progress = (parseInt(item.id) % 55) + 25;

                return (
                  <Link key={`${item.id}-${item.type}`} href={link} className="continue-card">
                    <div className="continue-img-container">
                      {cardImgSrc ? (
                        <img loading="lazy" src={cardImgSrc} alt={item.title} />
                      ) : (
                        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", background: "linear-gradient(135deg, #121526 0%, #0c0d16 100%)", padding: "20px", textAlign: "center" }}>
                          <ion-icon name="image-outline" style={{ fontSize: "2.5rem", color: "rgba(255,255,255,0.1)", marginBottom: "10px" }}></ion-icon>
                          <div style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--text-secondary)", lineHeight: 1.3, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical" }}>
                            {item.title}
                          </div>
                        </div>
                      )}
                      <div className="continue-play-overlay">
                        <ion-icon name="play-circle-outline" className="continue-play-icon"></ion-icon>
                      </div>
                      <div className="continue-progress-bar">
                        <div className="continue-progress-fill" style={{ width: `${progress}%` }}></div>
                      </div>
                    </div>
                    <div className="continue-details">
                      <div className="continue-text">
                        <div className="continue-title" title={item.title}>
                          {item.title}
                        </div>
                        <div className="continue-meta">{episodeInfo}</div>
                      </div>
                      <div className="continue-actions">
                        <button className="continue-btn-play" aria-label="Play">
                          <ion-icon name="play-circle"></ion-icon>
                        </button>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
            <button className="slider-btn next" aria-label="Slide Right" onClick={handleScrollRight}>
              <ion-icon name="chevron-forward-outline"></ion-icon>
            </button>
          </div>
        </section>
      )}

      {/* Main Movie Content Sections */}
      <div className="container">
        {/* New in Theaters (Cinematic 16:9 Logo Cards) */}
        {newInTheaters.length > 0 && (
          <section className="reveal-section">
            <div className="section-heading">
              <h2 className="section-title">
                New in Theaters
                <Link href="/movies?list=now_playing" className="section-arrow-link">
                  See all <ion-icon name="chevron-forward-outline"></ion-icon>
                </Link>
              </h2>
              <p className="section-subtitle">Currently playing in cinemas</p>
            </div>
            <div className="movie-slider-wrapper">
              <button className="slider-btn prev" aria-label="Slide Left" onClick={handleScrollLeft}>
                <ion-icon name="chevron-back-outline"></ion-icon>
              </button>
              <div className="movie-slider home-wide-slider">
                {newInTheaters.map((movie) => {
                  const href = `/details?id=${movie.id}&type=movie`;
                  return (
                    <Link
                      key={`theater-${movie.id}`}
                      href={href}
                      className="home-landscape-card theater-card"
                      onClick={(e) => handleTopCardNavigate(e, href)}
                    >
                      <img
                        loading="lazy"
                        src={`https://image.tmdb.org/t/p/w780${movie.backdrop_path}`}
                        alt={movie.title}
                      />
                      <div className="home-landscape-scrim" />
                      {movie.logoUrl ? (
                        <img
                          loading="lazy"
                          src={movie.logoUrl}
                          alt={movie.title}
                          className="home-landscape-logo"
                        />
                      ) : (
                        <div className="home-landscape-label">{movie.title}</div>
                      )}
                    </Link>
                  );
                })}
              </div>
              <button className="slider-btn next" aria-label="Slide Right" onClick={handleScrollRight}>
                <ion-icon name="chevron-forward-outline"></ion-icon>
              </button>
            </div>
          </section>
        )}

        {/* TOP 10 Today (Spotlight + Ranked Posters) */}
        {topTen.length > 0 && (
          <section className="reveal-section top10-section">
            <div className="section-heading">
              <h2 className="section-title">
                TOP 10 on Plotoryx
                <Link href="/trending" className="section-arrow-link">See all <ion-icon name="chevron-forward-outline"></ion-icon></Link>
              </h2>
              <p className="section-subtitle">Most watched today</p>
            </div>
            <div className="movie-slider-wrapper">
              <button className="slider-btn prev" aria-label="Slide Left" onClick={handleScrollLeft}>
                <ion-icon name="chevron-back-outline"></ion-icon>
              </button>
              <div className="movie-slider top10-slider">
                {topTen.map((item, idx) => {
                  const rank = idx + 1;
                  const itemType = item.media_type === "tv" || (!item.title && item.name) ? "tv" : "movie";
                  const itemTitle = item.title || item.name || "Untitled";
                  const releaseDate = item.release_date || item.first_air_date || "";
                  const year = releaseDate ? releaseDate.substring(0, 4) : "";
                  const rating = item.vote_average && item.vote_average > 0
                    ? (Math.round(item.vote_average * 10) / 10).toFixed(1)
                    : null;
                  const href = `/details?id=${item.id}&type=${itemType}`;
                  const itemComingSoon = isComingSoon(item);

                  if (rank === 1) {
                    const spotlightBg = item.backdrop_path
                      ? `https://image.tmdb.org/t/p/w1280${item.backdrop_path}`
                      : item.poster_path
                        ? `https://image.tmdb.org/t/p/w780${item.poster_path}`
                        : "";

                    return (
                      <Link
                        key={`top-${item.id}`}
                        href={href}
                        className="top10-card top10-spotlight-card"
                        onClick={(e) => handleTopCardNavigate(e, href)}
                      >
                        <div className="top10-card-frame top10-spotlight-frame">
                          <div className="card-rank-badge">
                            <span className="card-rank-top">TOP</span>
                            <span className="card-rank-num">1</span>
                          </div>
                          {itemComingSoon && (
                            <div className="card-coming-soon-badge">Coming Soon</div>
                          )}
                          {spotlightBg && (
                            <img loading="lazy" src={spotlightBg} alt={itemTitle} className="top10-bg-img" />
                          )}
                          <div className="top10-spotlight-scrim" />
                          <div className="top10-spotlight-overlay">
                            {topOneLogoUrl ? (
                              <img
                                src={topOneLogoUrl}
                                alt={itemTitle}
                                className="top10-logo-img"
                              />
                            ) : (
                              <div className="top10-fallback-title">{itemTitle}</div>
                            )}
                            {topOneCast && (
                              <div className="top10-cast-line">{topOneCast}</div>
                            )}
                            {item.overview && (
                              <p className="top10-overview">{item.overview}</p>
                            )}
                            {topOneTrailerKey ? (
                              <button
                                type="button"
                                className="top10-trailer-btn"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setTrailerOpen(true);
                                }}
                              >
                                <ion-icon name="play-outline"></ion-icon>
                                See trailer
                              </button>
                            ) : (
                              <span className="top10-trailer-btn">
                                <ion-icon name="information-circle-outline"></ion-icon>
                                View details
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="movie-info">
                          <div className="movie-title">{itemTitle}</div>
                          <div className="movie-meta">
                            {rating && (
                              <span className="meta-rating">
                                <ion-icon name="star"></ion-icon>{rating}
                              </span>
                            )}
                            {year && <>{rating && <span className="meta-dot"></span>}<span>{year}</span></>}
                            {(rating || year) && <span className="meta-dot"></span>}
                            <span className="media-type">{itemType === "movie" ? "Movie" : "TV"}</span>
                          </div>
                        </div>
                      </Link>
                    );
                  }

                  const posterSrc = item.poster_path
                    ? `https://image.tmdb.org/t/p/w500${item.poster_path}`
                    : item.backdrop_path
                      ? `https://image.tmdb.org/t/p/w780${item.backdrop_path}`
                      : "";

                  return (
                    <Link
                      key={`top-${item.id}`}
                      href={href}
                      className="top10-card top10-poster-card"
                      onClick={(e) => handleTopCardNavigate(e, href)}
                    >
                      <div className="top10-card-frame top10-poster-frame">
                        <div className="card-rank-badge">
                          <span className="card-rank-top">TOP</span>
                          <span className="card-rank-num">{rank}</span>
                        </div>
                        {itemComingSoon && (
                          <div className="card-coming-soon-badge">Coming Soon</div>
                        )}
                        {posterSrc ? (
                          <img loading="lazy" src={posterSrc} alt={itemTitle} className="top10-bg-img" />
                        ) : (
                          <div className="no-poster">
                            <ion-icon name="image-outline" style={{ fontSize: "2.2rem", color: "rgba(255,255,255,0.1)" }}></ion-icon>
                          </div>
                        )}
                        <div className="movie-card-gradient" />
                      </div>
                      <div className="movie-info">
                        <div className="movie-title">{itemTitle}</div>
                        <div className="movie-meta">
                          {rating && (
                            <span className="meta-rating">
                              <ion-icon name="star"></ion-icon>{rating}
                            </span>
                          )}
                          {year && <>{rating && <span className="meta-dot"></span>}<span>{year}</span></>}
                          {(rating || year) && <span className="meta-dot"></span>}
                          <span className="media-type">{itemType === "movie" ? "Movie" : "TV"}</span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
              <button className="slider-btn next" aria-label="Slide Right" onClick={handleScrollRight}>
                <ion-icon name="chevron-forward-outline"></ion-icon>
              </button>
            </div>
          </section>
        )}

        {/* Trending Today */}
        <section className="reveal-section">
          <div className="section-heading">
            <h2 className="section-title">
              Trending Today
              <Link href="/trending" className="section-arrow-link">See all <ion-icon name="chevron-forward-outline"></ion-icon></Link>
            </h2>
            <p className="section-subtitle">Hottest titles right now</p>
          </div>
          <div className="movie-slider-wrapper">
            <button className="slider-btn prev" aria-label="Slide Left" onClick={handleScrollLeft}>
              <ion-icon name="chevron-back-outline"></ion-icon>
            </button>
            <div className="movie-slider">
              {trending?.results?.slice(0, 18).map((item) => (
                <MovieCard key={item.id} item={item} />
              ))}
            </div>
            <button className="slider-btn next" aria-label="Slide Right" onClick={handleScrollRight}>
              <ion-icon name="chevron-forward-outline"></ion-icon>
            </button>
          </div>
        </section>

        {/* Popular Movies */}
        <section className="reveal-section">
          <div className="section-heading">
            <h2 className="section-title">
              Popular Movies
              <Link href="/movies" className="section-arrow-link">See all <ion-icon name="chevron-forward-outline"></ion-icon></Link>
            </h2>
            <p className="section-subtitle">Top-rated films streaming now</p>
          </div>
          <div className="movie-slider-wrapper">
            <button className="slider-btn prev" aria-label="Slide Left" onClick={handleScrollLeft}>
              <ion-icon name="chevron-back-outline"></ion-icon>
            </button>
            <div className="movie-slider">
              {popularMovies?.results?.slice(0, 18).map((item) => (
                <MovieCard key={item.id} item={item} />
              ))}
            </div>
            <button className="slider-btn next" aria-label="Slide Right" onClick={handleScrollRight}>
              <ion-icon name="chevron-forward-outline"></ion-icon>
            </button>
          </div>
        </section>

        {/* Top Rated TV Shows */}
        <section className="reveal-section">
          <div className="section-heading">
            <h2 className="section-title">
              Top Rated TV Shows
              <Link href="/tv" className="section-arrow-link">See all <ion-icon name="chevron-forward-outline"></ion-icon></Link>
            </h2>
            <p className="section-subtitle">Binge-worthy series on demand</p>
          </div>
          <div className="movie-slider-wrapper">
            <button className="slider-btn prev" aria-label="Slide Left" onClick={handleScrollLeft}>
              <ion-icon name="chevron-back-outline"></ion-icon>
            </button>
            <div className="movie-slider">
              {topTv?.results?.slice(0, 18).map((item) => (
                <MovieCard key={item.id} item={item} />
              ))}
            </div>
            <button className="slider-btn next" aria-label="Slide Right" onClick={handleScrollRight}>
              <ion-icon name="chevron-forward-outline"></ion-icon>
            </button>
          </div>
        </section>

        {/* Browse by Genre (Visual Backdrop Cards) */}
        {genreCards.length > 0 && (
          <section className="reveal-section">
            <div className="section-heading">
              <h2 className="section-title">
                Browse by Genre
                <Link href="/genres" className="section-arrow-link">
                  See all <ion-icon name="chevron-forward-outline"></ion-icon>
                </Link>
              </h2>
              <p className="section-subtitle">Find something in your mood</p>
            </div>
            <div className="movie-slider-wrapper">
              <button className="slider-btn prev" aria-label="Slide Left" onClick={handleScrollLeft}>
                <ion-icon name="chevron-back-outline"></ion-icon>
              </button>
              <div className="movie-slider home-wide-slider home-genre-slider">
                {genreCards.map((g) => (
                  <Link
                    key={`home-genre-${g.id}`}
                    href={`/movies?genre=${g.id}`}
                    className="home-landscape-card home-genre-card"
                  >
                    {g.backdropPath && (
                      <img
                        loading="lazy"
                        src={`https://image.tmdb.org/t/p/w780${g.backdropPath}`}
                        alt={g.name}
                      />
                    )}
                    <div
                      className="home-genre-tint"
                      style={{
                        background: `radial-gradient(ellipse at 18% 92%, ${g.accent} 0%, transparent 65%), linear-gradient(to top, rgba(6, 6, 8, 0.88) 0%, rgba(6, 6, 8, 0.16) 55%, transparent 100%)`,
                      }}
                    />
                    <div className="home-landscape-label">{g.name}</div>
                  </Link>
                ))}
              </div>
              <button className="slider-btn next" aria-label="Slide Right" onClick={handleScrollRight}>
                <ion-icon name="chevron-forward-outline"></ion-icon>
              </button>
            </div>
          </section>
        )}

        {/* Franchises (Collection Cards) */}
        {franchiseCards.length > 0 && (
          <section className="reveal-section">
            <div className="section-heading">
              <h2 className="section-title">Franchises</h2>
              <p className="section-subtitle">Iconic sagas and cinematic universes</p>
            </div>
            <div className="movie-slider-wrapper">
              <button className="slider-btn prev" aria-label="Slide Left" onClick={handleScrollLeft}>
                <ion-icon name="chevron-back-outline"></ion-icon>
              </button>
              <div className="movie-slider home-wide-slider">
                {franchiseCards.map((f) => (
                  <Link
                    key={`franchise-${f.id}`}
                    href={`/collection?id=${f.id}`}
                    className="home-landscape-card franchise-card"
                  >
                    <img
                      loading="lazy"
                      src={`https://image.tmdb.org/t/p/w780${f.backdropPath}`}
                      alt={f.title}
                    />
                    <div className="home-landscape-scrim" />
                    <div className="home-landscape-label">{f.title}</div>
                  </Link>
                ))}
              </div>
              <button className="slider-btn next" aria-label="Slide Right" onClick={handleScrollRight}>
                <ion-icon name="chevron-forward-outline"></ion-icon>
              </button>
            </div>
          </section>
        )}

        {/* Coming Soon (Upcoming Release Date Cards) */}
        {comingSoonMovies.length > 0 && (
          <section className="reveal-section">
            <div className="section-heading">
              <h2 className="section-title">
                Coming Soon
                <Link href="/movies?list=upcoming" className="section-arrow-link">
                  See all <ion-icon name="chevron-forward-outline"></ion-icon>
                </Link>
              </h2>
              <p className="section-subtitle">Upcoming theatrical &amp; streaming releases</p>
            </div>
            <div className="movie-slider-wrapper">
              <button className="slider-btn prev" aria-label="Slide Left" onClick={handleScrollLeft}>
                <ion-icon name="chevron-back-outline"></ion-icon>
              </button>
              <div className="movie-slider home-wide-slider">
                {comingSoonMovies.map((movie) => {
                  const href = `/details?id=${movie.id}&type=movie`;
                  const shortDate = formatShortDate(movie.release_date);
                  return (
                    <Link
                      key={`soon-${movie.id}`}
                      href={href}
                      className="home-landscape-card soon-card"
                      onClick={(e) => handleTopCardNavigate(e, href)}
                    >
                      <img
                        loading="lazy"
                        src={`https://image.tmdb.org/t/p/w780${movie.backdrop_path}`}
                        alt={movie.title}
                      />
                      <div className="home-landscape-scrim" />
                      {shortDate && (
                        <span className="home-soon-date-pill">{shortDate}</span>
                      )}
                      {movie.logoUrl ? (
                        <img
                          loading="lazy"
                          src={movie.logoUrl}
                          alt={movie.title}
                          className="home-landscape-logo"
                        />
                      ) : (
                        <div className="home-landscape-label">{movie.title}</div>
                      )}
                    </Link>
                  );
                })}
              </div>
              <button className="slider-btn next" aria-label="Slide Right" onClick={handleScrollRight}>
                <ion-icon name="chevron-forward-outline"></ion-icon>
              </button>
            </div>
          </section>
        )}
      </div>

      {/* Trailer Modal for TOP 1 */}
      {trailerOpen && topOneTrailerKey && (
        <div
          className="trailer-modal-overlay"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setTrailerOpen(false);
          }}
        >
          <div className="trailer-modal-box">
            <div className="trailer-modal-header">
              <span className="trailer-modal-title">
                {topTen[0]?.title || topTen[0]?.name} — Official Trailer
              </span>
              <button
                type="button"
                className="trailer-modal-close"
                onClick={() => setTrailerOpen(false)}
                aria-label="Close trailer"
              >
                <ion-icon name="close-outline"></ion-icon>
              </button>
            </div>
            <div className="trailer-modal-player">
              <iframe
                src={`https://www.youtube.com/embed/${topOneTrailerKey}?autoplay=1&rel=0`}
                title="Official Trailer"
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}

      {/* Roulette Result Modal Overlay */}
      {rouletteActive && (
        <div
          className="roulette-modal-overlay active"
          id="rouletteModal"
          onClick={(e) => {
            if (e.target.id === "rouletteModal") closeRoulette();
          }}
        >
          <div className={`roulette-modal-container ${shuffling ? "shuffling" : "reveal-active"}`}>
            <button className="roulette-modal-close" id="closeRouletteBtn" aria-label="Close random choice" onClick={closeRoulette}>
              <ion-icon name="close-outline"></ion-icon>
            </button>

            <div
              className="roulette-modal-banner"
              id="rouletteBanner"
              style={{
                backgroundImage: `url('${
                  shuffleTempItem?.backdrop_path
                    ? `https://image.tmdb.org/t/p/w780${shuffleTempItem.backdrop_path}`
                    : "/assets/images/hero-fallback.jpg"
                }')`,
              }}
            >
              <div className="roulette-modal-gradient"></div>
            </div>

            <div className="roulette-modal-content" style={{ padding: "28px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
                <span id="rouletteBadge" style={{ background: "var(--accent-gradient)", color: "white", padding: "3px 10px", borderRadius: "4px", fontSize: "0.7rem", fontWeight: "700", letterSpacing: "0.5px", textTransform: "uppercase" }}>
                  {rouletteType === "movie" ? "Movie" : "TV Series"}
                </span>
                <span id="rouletteRating" style={{ color: "#ffb12a", fontWeight: "700", display: "flex", alignItems: "center", gap: "3px", fontSize: "0.9rem" }}>
                  <ion-icon name="star"></ion-icon>{" "}
                  {shuffleTempItem?.vote_average ? (Math.round(shuffleTempItem.vote_average * 10) / 10).toFixed(1) : "N/A"}
                </span>
              </div>
              <h2 id="rouletteTitle" style={{ fontSize: "1.8rem", fontWeight: "800", marginBottom: "12px", fontFamily: "var(--font-family-title)", lineHeight: "1.2" }}>
                {shuffleTempItem?.title || shuffleTempItem?.name || "Untitled"}
              </h2>
              <p id="rouletteOverview" style={{ color: "var(--text-secondary)", fontSize: "0.9rem", lineHeight: "1.6", marginBottom: "24px", display: "-webkit-box", WebkitLineClamp: "4", LineClamp: "4", WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                {shuffling ? "Shuffling list..." : shuffleWinner?.overview || "No description available."}
              </p>

              <div className="roulette-modal-actions" style={{ display: "flex", gap: "12px" }}>
                <Link
                  id="rouletteWatchLink"
                  href={`/watch?id=${shuffleWinner?.id}&type=${rouletteType}`}
                  className="btn btn-primary"
                  style={{ flex: 1, borderRadius: "8px", padding: "12px", fontWeight: "700", textAlign: "center", justifyContent: "center" }}
                  onClick={closeRoulette}
                >
                  <ion-icon name="play" style={{ fontSize: "1.2rem", marginRight: "4px" }}></ion-icon> Watch Now
                </Link>
                <button
                  id="rouletteReshuffleBtn"
                  className="btn btn-secondary"
                  style={{ flex: 1, borderRadius: "8px", padding: "12px", fontWeight: "700", textAlign: "center", justifyContent: "center" }}
                  onClick={triggerRoulette}
                  disabled={shuffling}
                >
                  <ion-icon name="refresh-outline" style={{ fontSize: "1.2rem", marginRight: "4px" }}></ion-icon> Shuffle Again
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---- FLOATING SHUFFLE FAB ---- */}
      {/* FAB Button */}
      <button
        className={`shuffle-fab ${shuffleOpen ? "fab-open" : ""}`}
        onClick={() => setShuffleOpen(o => !o)}
        title="Surprise Me"
        aria-label="Open Shuffle"
      >
        <ion-icon name={shuffleOpen ? "close-outline" : "shuffle-outline"}></ion-icon>
      </button>

      {/* FAB Tooltip label */}
      {!shuffleOpen && (
        <div className="shuffle-fab-label">Surprise Me</div>
      )}

      {/* Shuffle Popup Panel */}
      {shuffleOpen && (
        <div className="shuffle-popup" role="dialog" aria-label="Surprise Me Picker">
          <div className="shuffle-popup-glow" aria-hidden="true" />
          <div className="shuffle-popup-header">
            <div>
              <div className="shuffle-popup-title">Surprise Me</div>
              <div className="shuffle-popup-sub">Set your mood and roll a random pick</div>
            </div>
            <button
              type="button"
              className="shuffle-popup-close"
              onClick={() => setShuffleOpen(false)}
              aria-label="Close Surprise Me"
            >
              <ion-icon name="close-outline"></ion-icon>
            </button>
          </div>

          {/* Type */}
          <div className="shuffle-popup-section">
            <div className="shuffle-popup-label">Format</div>
            <div className="shuffle-segmented">
              {[
                { v: "movie", l: "Movies", icon: "film-outline" },
                { v: "tv",    l: "TV Shows", icon: "tv-outline" },
              ].map(({ v, l, icon }) => (
                <button
                  key={v}
                  type="button"
                  className={`shuffle-seg-btn ${rouletteType === v ? "selected" : ""}`}
                  onClick={() => setRouletteType(v)}
                >
                  <ion-icon name={icon}></ion-icon>
                  <span>{l}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Genres */}
          <div className="shuffle-popup-section">
            <div className="shuffle-popup-label-row">
              <span className="shuffle-popup-label" style={{ marginBottom: 0 }}>
                Genres
              </span>
              {rouletteGenres.length > 0 ? (
                <button
                  type="button"
                  className="shuffle-reset-mini"
                  onClick={() => setRouletteGenres([])}
                >
                  Clear ({rouletteGenres.length})
                </button>
              ) : (
                <span className="shuffle-hint-mini">Pick any</span>
              )}
            </div>
            <div className="shuffle-genre-grid">
              {ALL_GENRES.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  className={`genre-chip ${rouletteGenres.includes(id) ? "selected" : ""}`}
                  onClick={() => toggleGenreChip(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Rating */}
          <div className="shuffle-popup-section">
            <div className="shuffle-popup-label">Min Rating</div>
            <div className="filter-chip-row">
              {[
                { v: "",  l: "Any" },
                { v: "6", l: "6+" },
                { v: "7", l: "7+" },
                { v: "8", l: "8+" },
              ].map(({ v, l }) => (
                <button
                  key={v || "any"}
                  type="button"
                  className={`filter-chip ${rouletteRating === v ? "selected" : ""}`}
                  onClick={() => setRouletteRating(v)}
                >
                  {v && <ion-icon name="star"></ion-icon>}
                  <span>{l}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Language */}
          <div className="shuffle-popup-section">
            <div className="shuffle-popup-label">Language</div>
            <div className="filter-chip-row">
              {[
                { v: "",   l: "Any" },
                { v: "en", l: "English" },
                { v: "ko", l: "Korean" },
                { v: "ja", l: "Japanese" },
                { v: "es", l: "Spanish" },
                { v: "fr", l: "French" },
              ].map(({ v, l }) => (
                <button
                  key={v || "any"}
                  type="button"
                  className={`filter-chip ${rouletteLang === v ? "selected" : ""}`}
                  onClick={() => setRouletteLang(v)}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            className="shuffle-popup-go"
            onClick={() => { setShuffleOpen(false); triggerRoulette(); }}
            disabled={shuffleLoading}
          >
            {shuffleLoading
              ? <><ion-icon name="sync-outline" className="spin"></ion-icon> Shuffling...</>
              : <><ion-icon name="shuffle-outline"></ion-icon> Find Something to Watch</>}
          </button>
        </div>
      )}
    </>
  );
}
