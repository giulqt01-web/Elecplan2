import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import AppShell from "./AppShell";
export const metadata: Metadata = { title: "ElecPlan PRO", description: "Gestion et conception électrique" };
export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="fr"><body><AppShell>{children}</AppShell></body></html>;
}
