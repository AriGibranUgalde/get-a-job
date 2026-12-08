import { AiUnavailable } from "@/lib/ai/groq";
import { readProfile } from "@/lib/ai/profile";
import { readJson } from "@/lib/body";
import { MAX_CHARS } from "@/lib/cv/pdf";
import { redactContacts } from "@/lib/cv/redact";
import { allow, clientIp } from "@/lib/limits";

export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }
  const body = await readJson(request);
  if ("tooLarge" in body) return body.tooLarge;
  const text = (body.data as { text?: unknown } | null)?.text;
  if (typeof text !== "string" || !text.trim() || text.length > MAX_CHARS) {
    return Response.json({ error: "invalid" }, { status: 400 });
  }
  if (!(await allow("perfil", clientIp(request)))) {
    return Response.json({ error: "limit" }, { status: 429 });
  }
  try {
    return Response.json({ profile: await readProfile(redactContacts(text)) });
  } catch (error) {
    if (!(error instanceof AiUnavailable)) throw error;
    return Response.json({ error: "ai_unavailable" }, { status: 503 });
  }
}
