import { NextResponse } from "next/server";

function normalize(str) {
  return (str || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

async function searchAniList(search, isMovie) {
  const query = `query ($search: String, $formats: [MediaFormat]) {
    Page(perPage: 15) {
      media(search: $search, type: ANIME, format_in: $formats, sort: POPULARITY_DESC) {
        id
        idMal
        format
        episodes
        seasonYear
        startDate { year }
        title { romaji english native }
      }
    }
  }`;

  const formats = isMovie ? ["MOVIE", "SPECIAL", "OVA"] : ["TV", "TV_SHORT", "ONA"];
  const res = await fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables: { search, formats } }),
  });

  if (!res.ok) return [];
  const data = await res.json();
  return data?.data?.Page?.media || [];
}

function pickBestMatch(candidates, { title, originalTitle, season, seasonYear, episodeCount, isMovie }) {
  if (!candidates.length) return null;

  const baseNorm = normalize(title);
  const origNorm = normalize(originalTitle);
  let best = null;
  let bestScore = -1e9;

  for (const m of candidates) {
    let score = 0;
    const tEng = normalize(m.title?.english);
    const tRom = normalize(m.title?.romaji);
    const startYear = m.startDate?.year || m.seasonYear || null;

    if (
      tEng === baseNorm ||
      tRom === baseNorm ||
      (origNorm && (tRom === origNorm || tEng === origNorm))
    ) {
      score += 35;
    } else if (
      tEng.includes(baseNorm) ||
      tRom.includes(baseNorm) ||
      (origNorm && (tRom.includes(origNorm) || tEng.includes(origNorm)))
    ) {
      score += 18;
    }

    if (seasonYear && startYear) {
      const diff = Math.abs(startYear - seasonYear);
      if (diff === 0) score += 60;
      else if (diff === 1) score += 25;
      else score -= diff * 10;
    }

    if (!isMovie && episodeCount && m.episodes) {
      const epDiff = Math.abs(m.episodes - episodeCount);
      if (epDiff === 0) score += 25;
      else if (epDiff <= 2) score += 10;
    }

    if (!isMovie && season > 1) {
      const combined = `${tEng} ${tRom}`;
      const sStr = String(season);
      if (
        combined.includes(`season ${sStr}`) ||
        combined.includes(`${sStr}nd season`) ||
        combined.includes(`${sStr}rd season`) ||
        combined.includes(`${sStr}th season`)
      ) {
        score += 30;
      }
    } else if (!isMovie && season === 1) {
      const combined = `${tEng} ${tRom}`;
      if (/season\s*[2-9]|[2-9](nd|rd|th)\s*season|part\s*[2-9]|final season/.test(combined)) {
        score -= 35;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }

  return best;
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const title = (searchParams.get("title") || "").trim();
  const originalTitle = (searchParams.get("originalTitle") || "").trim();
  const season = parseInt(searchParams.get("season") || "1", 10) || 1;
  const yearParam = parseInt(searchParams.get("year") || "0", 10) || null;
  const episodeCount = parseInt(searchParams.get("episodes") || "0", 10) || null;
  const isMovie = searchParams.get("type") === "movie";

  if (!title) {
    return NextResponse.json({ error: "Missing title" }, { status: 400 });
  }

  try {
    const searches = [searchAniList(title, isMovie)];
    if (!isMovie && season > 1) {
      searches.push(searchAniList(`${title} Season ${season}`, false));
    }
    if (originalTitle && normalize(originalTitle) !== normalize(title)) {
      searches.push(searchAniList(originalTitle, isMovie));
    }

    const pages = await Promise.all(searches);
    const seen = new Map();
    for (const list of pages) {
      for (const item of list) {
        if (item?.id && !seen.has(item.id)) seen.set(item.id, item);
      }
    }

    const best = pickBestMatch(Array.from(seen.values()), {
      title,
      originalTitle,
      season,
      seasonYear: yearParam,
      episodeCount,
      isMovie,
    });

    if (!best) {
      return NextResponse.json({ anilistId: null, malId: null });
    }

    return NextResponse.json(
      {
        anilistId: best.id || null,
        malId: best.idMal || null,
        title: best.title?.english || best.title?.romaji || title,
        episodes: best.episodes || null,
      },
      {
        headers: {
          "Cache-Control": "public, max-age=86400, s-maxage=86400",
        },
      }
    );
  } catch (err) {
    console.error("AniList lookup error:", err);
    return NextResponse.json({ anilistId: null, malId: null });
  }
}
