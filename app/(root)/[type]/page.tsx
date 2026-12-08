import { notFound } from "next/navigation";

// The persistent workspace layout renders listings from the browser cache.
export default async function Page({ params }: SearchParamProps) {
  const type = (await params)?.type;
  if (typeof type !== "string" || !["documents", "images", "media", "others"].includes(type)) notFound();
  return null;
}
