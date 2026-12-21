import { Suspense } from "react";
import { LaunchPage } from "@/components/launch-page";

export default function Page() {
  return (
    <Suspense fallback={<p className="font-mono text-sm text-mute">Preparing launch rails…</p>}>
      <LaunchPage />
    </Suspense>
  );
}
