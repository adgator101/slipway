export function storeErrorResponse(error: unknown, fallback: string): Response {
  const message = error instanceof Error ? error.message : fallback;
  const status = message.includes("Supabase") ? 503 : 500;
  return Response.json({ error: message }, { status });
}
