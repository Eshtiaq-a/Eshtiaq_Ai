import { useEffect } from "react";
import Lenis from "lenis";
import { useReducedMotion } from "motion/react";

/**
 * Buttery page scroll via Lenis. Disabled when the visitor prefers reduced motion.
 * Touch devices keep native scrolling for better feel.
 */
export function SmoothScroll() {
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion) return;
    if (typeof window === "undefined") return;

    const coarse = window.matchMedia("(pointer: coarse)").matches;
    if (coarse) return;

    const lenis = new Lenis({
      lerp: 0.09,
      wheelMultiplier: 0.92,
      touchMultiplier: 1,
      smoothWheel: true,
      autoRaf: true,
    });

    document.documentElement.classList.add("lenis");

    const onClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest?.("a[href^='#']") as HTMLAnchorElement | null;
      if (!anchor) return;
      const hash = anchor.getAttribute("href");
      if (!hash || hash === "#") return;
      const el = document.querySelector(hash);
      if (!el) return;
      event.preventDefault();
      lenis.scrollTo(el as HTMLElement, { offset: -72, duration: 1.15 });
    };

    document.addEventListener("click", onClick);

    return () => {
      document.removeEventListener("click", onClick);
      document.documentElement.classList.remove("lenis");
      lenis.destroy();
    };
  }, [reduceMotion]);

  return null;
}
