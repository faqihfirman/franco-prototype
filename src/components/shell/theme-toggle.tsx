"use client";

import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";

const DURATION_MS = 700;

function applyTheme(dark: boolean) {
  document.documentElement.classList.toggle("dark", dark);
  try {
    localStorage.setItem("theme", dark ? "dark" : "light");
  } catch {
    // penyimpanan diblokir, tema tetap berlaku untuk sesi ini
  }
}

/**
 * Tanpa state: ikon ditukar lewat CSS (dark:), pilihan disimpan di localStorage.
 * Tema baru melebar perlahan dari pojok kanan atas lewat View Transitions API.
 * Tanpa dukungan browser atau dengan prefers-reduced-motion, tema berganti seketika.
 */
export function ThemeToggle() {
  function toggle() {
    const dark = !document.documentElement.classList.contains("dark");
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduce || !document.startViewTransition) {
      applyTheme(dark);
      return;
    }

    const radius = Math.hypot(window.innerWidth, window.innerHeight);
    const transition = document.startViewTransition(() => applyTheme(dark));
    transition.ready
      .then(() => {
        document.documentElement.animate(
          { clipPath: ["circle(0px at 100% 0)", `circle(${radius}px at 100% 0)`] },
          { duration: DURATION_MS, easing: "cubic-bezier(0.65, 0, 0.35, 1)", pseudoElement: "::view-transition-new(root)" },
        );
      })
      .catch(() => {
        // transisi dibatalkan, tema sudah terpasang
      });
  }

  return (
    <Button variant="ghost" size="icon" onClick={toggle} aria-label="Ganti tema terang atau gelap">
      <Sun aria-hidden className="size-4 dark:hidden" />
      <Moon aria-hidden className="hidden size-4 dark:block" />
    </Button>
  );
}
