import Link from "next/link";
import { fetchFromTMDB, getTmdbLogoUrl, isComingSoon } from "@/config/tmdb";
import { FRANCHISE_LIST } from "@/config/homeCollections";
import CollectionClient from "@/components/CollectionClient";

export const dynamic = "force-dynamic";

export async function generateMetadata({ searchParams }) {
  const resolved = await searchParams;
  const id = resolved.id;
  if (!id) return { title: "Collection | Plotoryx" };

  const collection = await fetchFromTMDB(`/collection/${id}`);
  const name = collection?.name || "Collection";
  return {
    title: `${name} | Plotoryx`,
    description: collection?.overview || `Watch every film in ${name} in chronological order on Plotoryx.`,
  };
}

export default async function CollectionPage({ searchParams }) {
  const resolved = await searchParams;
  const id = resolved.id;

  if (!id) {
    return (
      <div className="container" style={{ paddingTop: "130px", paddingBottom: "80px", textAlign: "center" }}>
        <h1 style={{ marginBottom: "10px" }}>Collection Not Found</h1>
        <p style={{ color: "var(--text-secondary)", marginBottom: "24px" }}>
          Choose a franchise from the home page to view all films in order.
        </p>
        <Link href="/" className="btn btn-primary">
          Back to Home
        </Link>
      </div>
    );
  }

  const collection = await fetchFromTMDB(`/collection/${id}`);

  if (!collection || !collection.id) {
    return (
      <div className="container" style={{ paddingTop: "130px", paddingBottom: "80px", textAlign: "center" }}>
        <h1 style={{ marginBottom: "10px" }}>Collection Unavailable</h1>
        <p style={{ color: "var(--text-secondary)", marginBottom: "24px" }}>
          We couldn&apos;t load this collection right now.
        </p>
        <Link href="/" className="btn btn-primary">
          Back to Home
        </Link>
      </div>
    );
  }

  const rawParts = Array.isArray(collection.parts) ? [...collection.parts] : [];
  rawParts.sort((a, b) => {
    const da = a.release_date || "9999-12-31";
    const db = b.release_date || "9999-12-31";
    return da.localeCompare(db);
  });

  // Fetch per-film runtime and logo details concurrently
  const today = new Date().toISOString().slice(0, 10);
  const partDetails = await Promise.all(
    rawParts.map((p) =>
      fetchFromTMDB(`/movie/${p.id}`, {
        append_to_response: "images",
        include_image_language: "en,null",
      }).catch(() => null)
    )
  );

  const enrichedParts = rawParts.map((part, idx) => {
    const det = partDetails[idx];
    return {
      ...part,
      runtime: det?.runtime || 0,
      status: det?.status || part.status || "",
      logoUrl: det?.images ? getTmdbLogoUrl(det.images, "w500") : "",
      comingSoon: isComingSoon(det || part, today),
    };
  });

  // Fetch other curated franchises for "More Franchises" row below
  const otherFranchisesMeta = FRANCHISE_LIST.filter((f) => String(f.id) !== String(id)).slice(0, 8);
  const otherCollections = await Promise.all(
    otherFranchisesMeta.map((f) => fetchFromTMDB(`/collection/${f.id}`).catch(() => null))
  );
  const moreFranchises = otherFranchisesMeta
    .map((f, idx) => {
      const col = otherCollections[idx];
      const bg = col?.backdrop_path || col?.parts?.find((p) => p.backdrop_path)?.backdrop_path || "";
      if (!col || !bg) return null;
      return {
        id: f.id,
        title: f.title,
        backdropPath: bg,
      };
    })
    .filter(Boolean);

  return (
    <CollectionClient
      collection={collection}
      parts={enrichedParts}
      moreFranchises={moreFranchises}
    />
  );
}
