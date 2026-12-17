import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import AppShell from "./AppShell";
export const metadata: Metadata = { title: "ElecPlan PRO", description: "Gestion et conception électrique", appleWebApp: { capable: true, title: "ElecPlan", statusBarStyle: "default" } };
export const viewport: Viewport = { themeColor: "#101e32" };
export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="fr"><body><AppShell>{children}</AppShell></body></html>;
}
