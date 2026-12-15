import { excerpt } from "@/lib/jobs/excerpt";
import type { RankedJob } from "@/lib/types";

export type Part = { text: string; hit: boolean };
export type Order = "match" | "date";

const SNIPPET = 220;

const bare = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

function plain(text: string) {
  let folded = "";
  const at: number[] = [];
  for (let index = 0; index < text.length; index++) {
    for (const unit of bare(text[index])) {
      folded += unit;
      at.push(index);
    }
  }
  return { folded, at };
}

function ranges(text: string, skill: string): [number, number][] {
  const name = skill.trim();
  if (name.length < 2) return [];
  const { folded, at } = plain(text);
  const wanted = bare(name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return [...folded.matchAll(new RegExp(`(?<![\\p{L}\\p{N}])${wanted}(?![\\p{L}\\p{N}+#])`, "gu"))]
    .map((match): [number, number] => [at[match.index], at[match.index + match[0].length - 1] + 1])
    .filter(([start, end]) => name.length > 2 || [name, name.toUpperCase()].includes(text.slice(start, end)));
}

export function highlight(text: string, skills: string[]): Part[] {
  const found = skills.flatMap((skill) => ranges(text, skill)).sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const parts: Part[] = [];
  let done = 0;
  for (const [start, end] of found) {
    if (start < done) continue;
    if (start > done) parts.push({ text: text.slice(done, start), hit: false });
    parts.push({ text: text.slice(start, end), hit: true });
    done = end;
  }
  if (done < text.length || !parts.length) parts.push({ text: text.slice(done), hit: false });
  return parts;
}

export const matchedSkills = ({ title, description }: RankedJob, skills: string[]) =>
  skills.filter((skill) => ranges(`${title} ${description}`, skill).length > 0);

export function snippet(description: string): string {
  const text = excerpt(description);
  if (text.length <= SNIPPET) return text;
  const head = text.slice(0, SNIPPET + 1);
  return `${head.slice(0, head.lastIndexOf(" ") > 0 ? head.lastIndexOf(" ") : SNIPPET).trim()}…`;
}

export const sortJobs = (jobs: RankedJob[], order: Order) =>
  order === "match" ? jobs : [...jobs].sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));

const PARAGRAPH = 380;

export function paragraphs(text: string): string[] {
  const parts: string[] = [];
  let current = "";
  for (const sentence of text.split(/(?<=[.!?])\s+(?=[\p{Lu}\d¡¿"“(])/u)) {
    if (current && current.length + sentence.length + 1 > PARAGRAPH) {
      parts.push(current);
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }
  return current ? [...parts, current] : parts;
}
