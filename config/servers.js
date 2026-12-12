/**
 * Streaming embed server configuration.
 *
 * `enabled: true` servers are shown in the player UI and probed by `/api/check_servers`.
 * `enabled: false` servers are disabled for now until their upstream domains recover.
 */
export const SERVERS = [
  {
    id: 1,
    name: "VidLink.pro",
    baseUrl: "https://vidlink.pro",
    enabled: true,
    supportsAnimeAudio: true,
    movieUrl: (id) =>
      `https://vidlink.pro/movie/${id}?primaryColor=e50914&autoplay=true`,
    tvUrl: (id, season, episode) =>
      `https://vidlink.pro/tv/${id}/${season}/${episode}?primaryColor=e50914&autoplay=true`,
    animeUrl: ({ malId, episode, audio }) =>
      malId
        ? `https://vidlink.pro/anime/${malId}/${episode}/${audio}?primaryColor=e50914&autoplay=true&fallback=true`
        : null,
  },
  {
    id: 2,
    name: "VidFast",
    baseUrl: "https://vidfast.vc",
    enabled: true,
    movieUrl: (id) =>
      `https://vidfast.vc/movie/${id}?autoPlay=true&theme=e50914`,
    tvUrl: (id, season, episode) =>
      `https://vidfast.vc/tv/${id}/${season}/${episode}?autoPlay=true&theme=e50914`,
  },
  {
    id: 3,
    name: "VidRock",
    baseUrl: "https://vidrock.net",
    enabled: true,
    movieUrl: (id) =>
      `https://vidrock.net/movie/${id}?autoplay=true&theme=e50914`,
    tvUrl: (id, season, episode) =>
      `https://vidrock.net/tv/${id}/${season}/${episode}?autoplay=true&theme=e50914`,
  },
  {
    id: 4,
    name: "VidNest",
    baseUrl: "https://vidnest.fun",
    enabled: true,
    supportsAnimeAudio: true,
    movieUrl: (id) => `https://vidnest.fun/movie/${id}`,
    tvUrl: (id, season, episode) =>
      `https://vidnest.fun/tv/${id}/${season}/${episode}`,
    animeUrl: ({ anilistId, episode, audio }) =>
      anilistId
        ? `https://vidnest.fun/anime/${anilistId}/${episode}/${audio}`
        : null,
  },
  {
    id: 5,
    name: "EmbedMaster",
    baseUrl: "https://embedmaster.link",
    enabled: true,
    movieUrl: (id) => `https://embedmaster.link/movie/${id}`,
    tvUrl: (id, season, episode) =>
      `https://embedmaster.link/tv/${id}/${season}/${episode}`,
  },
  {
    id: 6,
    name: "VidSrc.su",
    baseUrl: "https://vidsrc.su",
    enabled: true,
    movieUrl: (id) => `https://vidsrc.su/embed/movie/${id}`,
    tvUrl: (id, season, episode) =>
      `https://vidsrc.su/embed/tv/${id}/${season}/${episode}`,
  },

  // Disabled servers (currently offline / timing out)
  {
    id: 101,
    name: "VidSrc.to",
    baseUrl: "https://vsrc.su",
    enabled: false,
    movieUrl: (id) => `https://vsrc.su/embed/movie/${id}?autoplay=1`,
    tvUrl: (id, season, episode) =>
      `https://vsrc.su/embed/tv/${id}/${season}/${episode}?autoplay=1`,
  },
  {
    id: 102,
    name: "VidSrc.me",
    baseUrl: "https://vidsrcme.ru",
    enabled: false,
    movieUrl: (id) => `https://vidsrcme.ru/embed/movie?tmdb=${id}&autoplay=1`,
    tvUrl: (id, season, episode) =>
      `https://vidsrcme.ru/embed/tv?tmdb=${id}&season=${season}&episode=${episode}&autoplay=1`,
  },
  {
    id: 103,
    name: "VidSrc.cc",
    baseUrl: "https://vidsrc.cc",
    enabled: false,
    movieUrl: (id) => `https://vidsrc.cc/v2/embed/movie/${id}?autoplay=1`,
    tvUrl: (id, season, episode) =>
      `https://vidsrc.cc/v2/embed/tv/${id}/${season}/${episode}?autoplay=1`,
  },
  {
    id: 104,
    name: "Embed.su",
    baseUrl: "https://embed.su",
    enabled: false,
    movieUrl: (id) => `https://embed.su/embed/movie/${id}?autoplay=1`,
    tvUrl: (id, season, episode) =>
      `https://embed.su/embed/tv/${id}/${season}/${episode}?autoplay=1`,
  },
  {
    id: 105,
    name: "AutoEmbed",
    baseUrl: "https://autoembed.cc",
    enabled: false,
    movieUrl: (id) => `https://autoembed.cc/embed/movie/${id}?autoplay=1`,
    tvUrl: (id, season, episode) =>
      `https://autoembed.cc/embed/tv/${id}?s=${season}&e=${episode}&autoplay=1`,
  },
  {
    id: 106,
    name: "MoviesAPI",
    baseUrl: "https://moviesapi.club",
    enabled: false,
    movieUrl: (id) => `https://moviesapi.club/movie/${id}?autoplay=1`,
    tvUrl: (id, season, episode) =>
      `https://moviesapi.club/tv/${id}/${season}/${episode}?autoplay=1`,
  },
  {
    id: 107,
    name: "SuperEmbed",
    baseUrl: "https://multiembed.to",
    enabled: false,
    movieUrl: (id) =>
      `https://multiembed.to/embed.php?type=movie&tmdb=${id}&autoplay=1`,
    tvUrl: (id, season, episode) =>
      `https://multiembed.to/embed.php?type=tv&tmdb=${id}&s=${season}&e=${episode}&autoplay=1`,
  },
];

export const ACTIVE_SERVERS = SERVERS.filter((server) => server.enabled);

/**
 * Returns the embed URL for a given server id, media type, and TMDB id.
 * For anime with mapped MAL/AniList IDs, routes Sub/Dub servers to `/anime/.../{sub|dub}`.
 */
export function getServerEmbedUrl(
  serverId,
  itemId,
  mediaType,
  seasonNum,
  episodeNum,
  animeContext = null
) {
  const server =
    ACTIVE_SERVERS.find((s) => s.id === serverId) || ACTIVE_SERVERS[0];

  if (
    animeContext?.isAnime &&
    animeContext?.audio &&
    server.animeUrl &&
    (animeContext.malId || animeContext.anilistId)
  ) {
    const ep = mediaType === "movie" ? 1 : episodeNum;
    const withinRange =
      !animeContext.episodes || ep <= animeContext.episodes;
    if (withinRange) {
      const url = server.animeUrl({
        malId: animeContext.malId,
        anilistId: animeContext.anilistId,
        episode: ep,
        audio: animeContext.audio,
      });
      if (url) return url;
    }
  }

  return mediaType === "movie"
    ? server.movieUrl(itemId)
    : server.tvUrl(itemId, seasonNum, episodeNum);
}
