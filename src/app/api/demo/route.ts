import { loadDemoFleet } from "@/lib/demo";
import { clearDemoData, listDeployments, publicDeployment } from "@/lib/store";

export async function POST() {
  const deployments = await loadDemoFleet();
  return Response.json({ deployments: deployments.map(publicDeployment) });
}

export async function DELETE() {
  await clearDemoData();
  const deployments = await listDeployments();
  return Response.json({ deployments: deployments.map(publicDeployment) });
}
