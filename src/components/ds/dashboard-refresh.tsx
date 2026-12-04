"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Menyegarkan data server tiap `seconds` detik saat tab terlihat. Tidak merender apa pun. */
export function DashboardRefresh({ seconds = 60 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, seconds * 1000);
    return () => clearInterval(t);
  }, [router, seconds]);
  return null;
}
