import type { Metadata } from "next";
import { Privacy } from "@/components/Privacy";
import { privacyMetadata } from "@/lib/site";

export const metadata: Metadata = privacyMetadata;

export default async function Page({ searchParams }: { searchParams: Promise<{ original?: string }> }) {
  return <Privacy original={(await searchParams).original !== undefined} />;
}
