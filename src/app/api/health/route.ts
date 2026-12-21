import { probeAll } from "@/lib/health";

export async function GET() {
  const health = await probeAll(false);
  return Response.json({ health });
}

export async function POST() {
  const health = await probeAll(true);
  return Response.json({ health });
}
