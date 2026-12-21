import { belongsToUsername } from "@/lib/account-scope";
import { readDeployment, subscribe } from "@/lib/engine";
import { storeErrorResponse } from "@/lib/http";
import { publicDeployment } from "@/lib/store";

export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const username = new URL(request.url).searchParams.get("username") ?? "";
  let existing;
  try {
    existing = await readDeployment(id);
  } catch (error) {
    return storeErrorResponse(error, "Could not load deployment.");
  }
  if (!existing || !belongsToUsername(existing, username)) {
    return Response.json({ error: "Deployment not found." }, { status: 404 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      const send = (payload: unknown) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };

      send({ deployment: publicDeployment(existing) });

      if (existing.status !== "running" && existing.status !== "queued") {
        controller.close();
        return;
      }

      const unsubscribe = subscribe(id, (deployment) => {
        send({ deployment: publicDeployment(deployment) });
        if (deployment.status !== "running" && deployment.status !== "queued") {
          unsubscribe();
          controller.close();
        }
      });

      request.signal.addEventListener("abort", () => {
        unsubscribe();
        try {
          controller.close();
        } catch {
          // already closed
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
