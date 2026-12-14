export function onRequestError(error: unknown, request: { path: string; method: string }) {
  const name = error instanceof Error ? error.name : typeof error;
  console.error(JSON.stringify({ level: "error", method: request.method, path: request.path.split("?")[0], error: name }));
}
