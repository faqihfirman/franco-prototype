import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SwRegister } from "./sw-register";

export const metadata: Metadata = {
  manifest: "/manifest.webmanifest",
  title: "Franco Driver",
  appleWebApp: { capable: true, title: "Franco", statusBarStyle: "default" },
  icons: { icon: "/icons/icon.svg", apple: "/icons/icon.svg" },
};
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#171717" }] };

export default function DriverLayout({ children }: { children: ReactNode }) {
  return <>{children}<SwRegister /></>;
}
