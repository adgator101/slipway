import type { Metadata } from "next";
import { HowItWorksPage } from "@/components/how-it-works-page";

export const metadata: Metadata = {
  title: "How a deploy works · Slipway",
  description: "A visual walkthrough of the SSH connection and each deploy step.",
};

export default function Page() {
  return <HowItWorksPage />;
}
