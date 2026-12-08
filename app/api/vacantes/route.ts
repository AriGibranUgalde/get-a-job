import { z } from "zod";
import { boundProfile } from "@/lib/ai/profile";
import { readJson } from "@/lib/body";
import { search } from "@/lib/jobs/search";
import { allow, clientIp } from "@/lib/limits";

const strings = z.array(z.string());

const body = z.object({
  profile: z
    .object({
      title: z.string(),
      relatedTitles: strings,
      yearsExperience: z.number(),
      skills: strings,
      languages: strings,
      country: z.string(),
    })
    .transform(boundProfile)
    .refine((profile) => profile.title),
  modes: z.array(z.enum(["remote", "hybrid", "onsite"])).max(3),
  country: z.string().regex(/^([A-Z]{2})?$/),
  region: z.string().max(80),
  locale: z.string().regex(/^[a-z]{2,3}(-([A-Z]{2}|[A-Z][a-z]{3}|\d{3})){0,2}$/),
});

export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }
  const raw = await readJson(request);
  if ("tooLarge" in raw) return raw.tooLarge;
  const input = body.safeParse(raw.data);
  if (!input.success) return Response.json({ error: "invalid" }, { status: 400 });
  if (!(await allow("busqueda", clientIp(request)))) {
    return Response.json({ error: "limit" }, { status: 429 });
  }
  return Response.json(await search(input.data));
}
