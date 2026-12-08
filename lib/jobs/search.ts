import { AiUnavailable } from "@/lib/ai/groq";
import { scoreJobs } from "@/lib/ai/score";
import { searchTerms } from "@/lib/ai/terms";
import { MAX_RESULTS } from "@/lib/client/results";
import { externalLinks } from "@/lib/jobs/links";
import { dedupe, filterJobs, rankLocally } from "@/lib/jobs/match";
import { runSources } from "@/lib/jobs/run";
import { allowAi } from "@/lib/limits";
import { sources } from "@/lib/sources";
import type { Criteria, SearchResponse, Warning } from "@/lib/types";

export async function search(input: Omit<Criteria, "terms">): Promise<SearchResponse> {
  const criteria = { ...input, terms: await searchTerms(input.profile.title, input.country) };
  const { jobs, failed } = await runSources(sources, criteria);
  const warnings: Warning[] = failed.map((detail) => ({ code: "source_failed", detail }));
  let ranked = rankLocally(filterJobs(dedupe(jobs), criteria), criteria);
  if (ranked.length && !(await allowAi("busqueda"))) {
    warnings.push({ code: "ai_unavailable", detail: "quota" });
  } else if (ranked.length) {
    try {
      const scores = new Map((await scoreJobs(criteria.profile, ranked, criteria.locale)).map((entry) => [entry.id, entry]));
      ranked = ranked
        .map((job) => ({ ...job, ...scores.get(job.id) }))
        .sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
    } catch (error) {
      if (!(error instanceof AiUnavailable)) throw error;
      warnings.push({ code: "ai_unavailable", detail: error.reason });
    }
  }
  const listed = ranked.slice(0, MAX_RESULTS).map((job) => ({ ...job, description: job.description.slice(0, 600) }));
  return { jobs: listed, warnings, links: externalLinks(criteria) };
}
