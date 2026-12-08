import { z } from "zod";

const ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const MODEL = "openai/gpt-oss-120b";
const MAX_PAUSE_SECONDS = 20;

export class AiUnavailable extends Error {
  constructor(readonly reason: "quota" | "failed") {
    super(reason);
  }
}

type Input<T> = { name: string; schema: z.ZodType<T>; system: string; user: string; maxTokens: number };

export async function chatJson<T>({ name, schema, system, user, maxTokens }: Input<T>): Promise<T> {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new AiUnavailable("failed");
  const { $schema, ...jsonSchema } = z.toJSONSchema(schema);
  try {
    const send = () =>
      fetch(ENDPOINT, {
        method: "POST",
        headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
        signal: AbortSignal.timeout(20_000),
        body: JSON.stringify({
          model: MODEL,
          reasoning_effort: "low",
          max_completion_tokens: maxTokens,
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
          response_format: { type: "json_schema", json_schema: { name, strict: true, schema: jsonSchema } },
        }),
      });
    let response = await send();
    const pause = response.status === 429 ? Number(response.headers.get("retry-after") ?? NaN) : NaN;
    if (pause >= 0 && pause <= MAX_PAUSE_SECONDS) {
      await new Promise((resolve) => setTimeout(resolve, pause * 1000));
      response = await send();
    }
    if (response.status === 429) throw new AiUnavailable("quota");
    if (!response.ok) throw new AiUnavailable("failed");
    const data = await response.json();
    return schema.parse(JSON.parse(data.choices[0].message.content));
  } catch (error) {
    throw error instanceof AiUnavailable ? error : new AiUnavailable("failed");
  }
}
