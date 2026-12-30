import { Suspense } from "react";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { AdminDashboard } from "@/components/admin-dashboard";
import { AdminLogin } from "@/components/admin-login";
import { currentAdminAccess } from "@/lib/admin-auth";
import { getAdmin } from "@/lib/store";

export const instant = false;

async function AdminGate() {
  await io();
  const access = await currentAdminAccess();
  if (!access.configured || (!access.gate && !access.session)) {
    notFound();
  }
  if (access.session) {
    return <AdminDashboard />;
  }
  const admin = await getAdmin();
  return <AdminLogin registered={admin.credentials.length > 0} />;
}

export default function AdminPage() {
  return (
    <Suspense fallback={<p className="px-4 py-6 text-sm text-mute">Loading admin…</p>}>
      <AdminGate />
    </Suspense>
  );
}
