import { fold } from "@/lib/jobs/normalize";
import { placement } from "@/lib/jobs/places";
import { matchesRegion } from "@/lib/jobs/regions";
import type { Criteria, Job, RankedJob } from "@/lib/types";

const DIRECT = ["Greenhouse", "Lever", "Ashby", "Workable", "Teamtailor"];

const isDirect = (job: Job) => !job.via && DIRECT.includes(job.source);

export const byScoreThenDirect = (a: RankedJob, b: RankedJob) =>
  (b.score ?? -1) - (a.score ?? -1) || Number(isDirect(b)) - Number(isDirect(a));

export function dedupe(jobs: Job[]): Job[] {
  const seen = new Map<string, Job>();
  for (const job of jobs) {
    const place = job.mode === "remote" && job.company ? "remote" : job.location;
    const key = [job.title, job.company, place].map((part) => fold(part).replace(/[^\p{L}\p{N}]/gu, "")).join("|");
    const kept = seen.get(key);
    if (!kept || (isDirect(job) && !isDirect(kept))) seen.set(key, job);
  }
  return [...seen.values()];
}

const SEARCHED_BY_REGION = ["Jooble"];

export function filterJobs(jobs: Job[], { modes, country, region }: Criteria): Job[] {
  return jobs.filter((job) => {
    if (job.mode && modes.length && !modes.includes(job.mode)) return false;
    if (country && placement(job, country) === "out") return false;
    if (job.mode === "remote" || SEARCHED_BY_REGION.includes(job.via ?? job.source)) return true;
    return matchesRegion(job.location, region, country);
  });
}

export const stripGender = (text: string) =>
  text.replace(/(?<=\p{L})(?:\((?:a|as|o|os|e|es|ra)\)|\/(?:a|as)(?!\p{L}))/giu, "");

const IRREGULAR: Record<string, string> = { jefa: "jefe", jueza: "juez", jueces: "juez", enfermeria: "enfermer" };

function stem(word: string): string {
  if (!/^\p{L}+$/u.test(word)) return word;
  if (IRREGULAR[word]) return IRREGULAR[word];
  let root = word;
  if (root.length > 5 && root.endsWith("coes")) root = `${root.slice(0, -3)}ao`;
  else if (root.length > 5 && root.endsWith("ais")) root = `${root.slice(0, -2)}l`;
  else if (root.length > 4 && root.endsWith("ies")) root = `${root.slice(0, -3)}y`;
  else if (root.length > 3 && root.endsWith("s") && !root.endsWith("ss")) root = root.slice(0, -1);
  if (IRREGULAR[root]) return IRREGULAR[root];
  return (root.length > 3 && /[ao]$/.test(root)) || (root.length > 4 && root.endsWith("e")) ? root.slice(0, -1) : root;
}

const words = (text: string) =>
  fold(stripGender(text))
    .split(/[^\p{L}\p{N}+#.]+/u)
    .map((word) => stem(word.replace(/\.+$/, "")))
    .filter(Boolean);

const stems = (list: string) => new Set(list.split(" ").map(stem));

const IGNORED = stems(
  "an and at by for in of on or the to al con de del el en es la las lo los para por se su un una y com da das do dos em na no um " +
    "ii iii iv mx jr sr ssr junior senior semi trainee intern becario practicante pasante estudiante egresado recien titulado " +
    "graduado graduate degree bachelor bacharel formado lic licenciado licenciatura profesional professional",
);

const WEAK = stems(
  "analista analyst asistente assistant associate auxiliar ayudante coordinador coordinator ejecutivo encargado engineer " +
    "especialista specialist general gerente ingeniero engenheiro jefe manager officer publico representante supervisor " +
    "tecnico technician registered",
);

function titleWords(title: string): string[] {
  const content = words(title).filter((word) => word.length >= 2 && !IGNORED.has(word));
  const specific = content.filter((word) => !WEAK.has(word));
  return specific.length ? specific : content;
}

const mentions = (text: string, phrase: string) =>
  new RegExp(`(?<![\\p{L}\\p{N}])${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}+#])`, "u").test(text);

function skillMatcher(skill: string) {
  const name = skill.trim();
  if (name.length === 2) {
    const exact = [name, name.toUpperCase()].filter((form) => form !== form.toLowerCase());
    return (raw: string) => exact.some((form) => raw.includes(form) && mentions(raw, form));
  }
  const phrase = words(name).join(" ");
  return (_raw: string, stemmed: string) => phrase.length > 1 && stemmed.includes(phrase) && mentions(stemmed, phrase);
}

const prepared = new WeakMap<Job, { title: Set<string>; text: string }>();

function prepare(job: Job) {
  let ready = prepared.get(job);
  if (!ready) {
    ready = { title: new Set(words(job.title)), text: words(`${job.title} ${job.description}`).join(" ") };
    prepared.set(job, ready);
  }
  return ready;
}

export function rankLocally(jobs: Job[], { profile, terms, country }: Criteria): RankedJob[] {
  const wanted = new Set([profile.title, ...profile.relatedTitles, ...terms].flatMap(titleWords));
  const skills = profile.skills.map(skillMatcher);

  return jobs
    .map((job) => {
      const { title, text } = prepare(job);
      const raw = `${job.title} ${job.description}`;
      const titleHits = [...wanted].filter((word) => title.has(word)).length;
      const skillHits = skills.filter((found) => found(raw, text)).length;
      const overYears = job.minYears !== null && job.minYears > profile.yearsExperience;
      const unknownCountry = Boolean(country) && placement(job, country) === "unknown";
      const weight = Math.min(titleHits, 2) * 3 + Math.min(skillHits, 6) - (overYears ? 4 : 0) - (unknownCountry ? 2 : 0);
      return { job, weight, related: titleHits + skillHits > 0, overYears };
    })
    .filter((entry) => entry.related)
    .sort((a, b) => b.weight - a.weight || (b.job.publishedAt ?? "").localeCompare(a.job.publishedAt ?? ""))
    .map(({ job, overYears }) => ({ ...job, score: null, reason: null, missing: [], overYears }));
}
