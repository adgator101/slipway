import type { Metadata } from "next";
import { ThemeProvider } from "@/components/theme";

export const instant = false;

export const metadata: Metadata = {
  title: "Slipway",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <div className="console min-h-screen">{children}</div>
    </ThemeProvider>
  );
}
