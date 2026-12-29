"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

const THEME_STORAGE_KEY = "helix-admin-theme";
const THEME_EVENT = "helix-admin-theme-change";
const GLASS_SELECTOR = ".admin-glass, .admin-glass-strong, .admin-glass-thin";

type Theme = "light" | "dark";

const readTheme = (): Theme =>
  document.documentElement.dataset.theme === "dark" ? "dark" : "light";

const subscribeToTheme = (onChange: () => void) => {
  window.addEventListener(THEME_EVENT, onChange);
  window.addEventListener("storage", onChange);

  return () => {
    window.removeEventListener(THEME_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
};

const getServerTheme = (): Theme => "light";

const applyTheme = (theme: Theme) => {
  document.documentElement.dataset.theme = theme;

  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Private browsing can deny storage; the theme still applies for this tab.
  }

  window.dispatchEvent(new Event(THEME_EVENT));
};

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/**
 * Drives the specular highlight on every liquid-glass surface under the
 * pointer. Coordinates are stored as percentages inside each element so the
 * highlight follows the light source like the reference material system.
 */
export function LiquidGlassPointer() {
  useEffect(() => {
    let frame = 0;
    let clientX = 0;
    let clientY = 0;
    let surface: HTMLElement | null = null;

    const update = () => {
      frame = 0;

      const root = document.documentElement;
      root.style.setProperty("--lg-pointer-x", `${clientX}px`);
      root.style.setProperty("--lg-pointer-y", `${clientY}px`);

      if (!surface) {
        return;
      }

      const rect = surface.getBoundingClientRect();

      if (rect.width === 0 || rect.height === 0) {
        return;
      }

      const x = clamp(((clientX - rect.left) / rect.width) * 100, -20, 120);
      const y = clamp(((clientY - rect.top) / rect.height) * 100, -20, 120);

      surface.style.setProperty("--lg-light-x", `${x.toFixed(1)}%`);
      surface.style.setProperty("--lg-light-y", `${y.toFixed(1)}%`);
    };

    const handlePointerMove = (event: PointerEvent) => {
      clientX = event.clientX;
      clientY = event.clientY;

      if (event.target instanceof Element) {
        surface = event.target.closest(GLASS_SELECTOR) as HTMLElement | null;
      } else {
        surface = null;
      }

      if (frame === 0) {
        frame = window.requestAnimationFrame(update);
      }
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);

      if (frame !== 0) {
        window.cancelAnimationFrame(frame);
      }
    };
  }, []);

  return null;
}

export function GlassThemeToggle({ className }: { className?: string }) {
  const theme = useSyncExternalStore(subscribeToTheme, readTheme, getServerTheme);

  useEffect(() => {
    let stored: string | null = null;

    try {
      stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    } catch {
      stored = null;
    }

    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const initial: Theme = stored === "dark" || stored === "light" ? stored : prefersDark ? "dark" : "light";

    document.documentElement.dataset.theme = initial;
    window.dispatchEvent(new Event(THEME_EVENT));
  }, []);

  const nextTheme = theme === "dark" ? "light" : "dark";

  return (
    <button
      type="button"
      className={cn("admin-icon-button", className)}
      onClick={() => applyTheme(nextTheme)}
      aria-label={`Switch to ${nextTheme} theme`}
      aria-pressed={theme === "dark"}
      title={`Switch to ${nextTheme} theme`}
    >
      {theme === "dark" ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
    </button>
  );
}
