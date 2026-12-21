import { buildOverview } from "@/lib/overview";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const probe = url.searchParams.get("probe") === "1";
  const overview = await buildOverview(probe);
  return Response.json(overview);
}
