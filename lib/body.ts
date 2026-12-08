const MAX_BYTES = 64 * 1024;

export async function readJson(request: Request): Promise<{ data: unknown } | { tooLarge: Response }> {
  const tooLarge = () => ({ tooLarge: Response.json({ error: "invalid" }, { status: 413 }) });
  if (Number(request.headers.get("content-length")) > MAX_BYTES) return tooLarge();
  const reader = request.body?.getReader();
  if (!reader) return { data: null };
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    size += part.value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel();
      return tooLarge();
    }
    chunks.push(part.value);
  }
  try {
    return { data: JSON.parse(await new Blob(chunks as BlobPart[]).text()) };
  } catch {
    return { data: null };
  }
}
