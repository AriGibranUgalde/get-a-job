import type { Metadata } from "next";
import { Privacy } from "@/components/Privacy";
import es from "@/messages/es.json";

export const metadata: Metadata = { title: `${es["privacy.title"]} | ${es["app.name"]}` };

export default async function Page({ searchParams }: { searchParams: Promise<{ original?: string }> }) {
  return <Privacy original={(await searchParams).original !== undefined} />;
}
