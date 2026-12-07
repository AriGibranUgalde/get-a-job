import { getMessages } from "@/lib/i18n/translate";
import { clientIp } from "@/lib/limits";

export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("lang") ?? "";
  const mayTranslate = request.headers.get("sec-fetch-site") !== "cross-site";
  return Response.json(await getMessages(code, clientIp(request), mayTranslate));
}
