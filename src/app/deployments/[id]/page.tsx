import { DeploymentDetailPage } from "@/components/deployment-detail-page";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DeploymentDetailPage id={id} />;
}
