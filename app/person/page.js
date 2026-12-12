import { fetchFromTMDB } from "@/config/tmdb";
import PersonClient from "@/components/PersonClient";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export async function generateMetadata({ searchParams }) {
  const resolved = await searchParams;
  const id = resolved.id;
  if (!id) return {};

  try {
    const person = await fetchFromTMDB(`/person/${id}`, {});
    if (!person) return {};
    const name = person.name || "Person";
    const description = person.biography
      ? person.biography.slice(0, 160)
      : `View filmography, biography, and credits for ${name} on Plotoryx.`;
    const image = person.profile_path
      ? `https://image.tmdb.org/t/p/w500${person.profile_path}`
      : "https://plotoryx.vercel.app/Plotoryx-Logo.png";

    return {
      title: `${name} | Plotoryx`,
      description,
      openGraph: {
        title: `${name} | Plotoryx`,
        description,
        images: [{ url: image, alt: name }],
      },
    };
  } catch {
    return {};
  }
}

export default async function PersonPage({ searchParams }) {
  const resolved = await searchParams;
  const id = resolved.id;

  if (!id) notFound();

  const person = await fetchFromTMDB(`/person/${id}`, {
    append_to_response: "combined_credits,external_ids",
  });

  if (!person) notFound();

  return <PersonClient person={person} />;
}
