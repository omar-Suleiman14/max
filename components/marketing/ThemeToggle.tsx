"use client";
import { useSyncExternalStore, type MouseEvent } from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "@/components/icons";
const subscribe = () => () => {};
/**
 * Light / dark for public pages and sites: a small pill with a knob that slides between a sun
 * and a moon. Expands the new theme outward from the button with a View Transition when supported.
 */
export function ThemeToggle() {
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const { resolvedTheme, setTheme } = useTheme();
  const dark = mounted && resolvedTheme === "dark";
  const label = dark ? "Switch to light mode" : "Switch to dark mode";

  const toggle = (event: MouseEvent<HTMLButtonElement>) => {
    const next = dark ? "light" : "dark";
    const doc = document as Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } };
    if (!doc.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setTheme(next);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const root = document.documentElement;
    root.style.setProperty("--theme-x", `${x}px`);
    root.style.setProperty("--theme-y", `${y}px`);
    root.style.setProperty("--theme-r", `${radius}px`);
    root.dataset.themeTransition = "true";
    const transition = doc.startViewTransition(() => {
      root.classList.toggle("dark", next === "dark");
      root.style.colorScheme = next;
      setTheme(next);
    });
    void transition.finished.finally(() => {
      delete root.dataset.themeTransition;
    });
  };

  return (
    <button type="button" aria-label={label} title={label} aria-pressed={dark} onClick={toggle} className="theme-switch" data-dark={dark || undefined}>
      <Sun className="theme-switch-icon theme-switch-sun" aria-hidden />
      <Moon className="theme-switch-icon theme-switch-moon" aria-hidden />
      <span className="theme-switch-knob" aria-hidden />
    </button>
  );
}
