import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/**
 * GSAP.com-inspired scrubbed kinetic typography & sticker-pill band.
 * Translates smoothly on the GPU in lockstep with scroll momentum.
 */
export function KineticBand() {
  const sectionRef = useRef<HTMLElement>(null);
  const topRowRef = useRef<HTMLDivElement>(null);
  const bottomRowRef = useRef<HTMLDivElement>(null);
  const stickerLeftRef = useRef<HTMLSpanElement>(null);
  const stickerRightRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || !sectionRef.current) return;

    const ctx = gsap.context(() => {
      if (topRowRef.current) {
        gsap.fromTo(
          topRowRef.current,
          { xPercent: -4 },
          {
            xPercent: 5,
            ease: "none",
            scrollTrigger: {
              trigger: sectionRef.current,
              start: "top bottom",
              end: "bottom top",
              scrub: 0.85,
            },
          },
        );
      }

      if (bottomRowRef.current) {
        gsap.fromTo(
          bottomRowRef.current,
          { xPercent: 5 },
          {
            xPercent: -4,
            ease: "none",
            scrollTrigger: {
              trigger: sectionRef.current,
              start: "top bottom",
              end: "bottom top",
              scrub: 0.85,
            },
          },
        );
      }

      if (stickerLeftRef.current) {
        gsap.fromTo(
          stickerLeftRef.current,
          { rotate: -6, y: 14 },
          {
            rotate: 4,
            y: -14,
            ease: "none",
            scrollTrigger: {
              trigger: sectionRef.current,
              start: "top bottom",
              end: "bottom top",
              scrub: 0.9,
            },
          },
        );
      }

      if (stickerRightRef.current) {
        gsap.fromTo(
          stickerRightRef.current,
          { rotate: 6, y: -12 },
          {
            rotate: -4,
            y: 12,
            ease: "none",
            scrollTrigger: {
              trigger: sectionRef.current,
              start: "top bottom",
              end: "bottom top",
              scrub: 0.9,
            },
          },
        );
      }
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      className="kinetic-band"
      aria-label="Engineering craft highlights"
    >
      <div className="kinetic-inner">
        <div className="kinetic-kicker mono">{"{ Built for speed & craft }"}</div>

        <div ref={topRowRef} className="kinetic-track">
          <span className="kinetic-word">AI Pipelines</span>
          <span ref={stickerLeftRef} className="kinetic-sticker sticker-green">
            22,950+ Wrecks
          </span>
          <span className="kinetic-word kinetic-outline">3D WebGL</span>
          <span className="kinetic-sticker sticker-orange">Live GitHub</span>
        </div>

        <div ref={bottomRowRef} className="kinetic-track kinetic-track-alt">
          <span className="kinetic-sticker sticker-cyan">NVIDIA NIM + Gemini</span>
          <span className="kinetic-word">Agent Gateways</span>
          <span ref={stickerRightRef} className="kinetic-sticker sticker-cream">
            Top 450 / 1,111
          </span>
          <span className="kinetic-word kinetic-outline">60fps Motion</span>
        </div>
      </div>
    </section>
  );
}
