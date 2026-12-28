import { useEffect, useRef } from "react";
import { ArrowUpRight, ShieldCheck } from "lucide-react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useReducedMotion } from "motion/react";
import { CopyButton } from "../components/CopyButton";
import { BuildingScene } from "../components/BuildingScene";

gsap.registerPlugin(ScrollTrigger);

const LINKEDIN_URL = "https://www.linkedin.com/in/eshtiaq-ahmad33/";
const CONTACT_EMAIL = "eshtiaqahmad14@gmail.com";

const HEADLINE: Array<{ text: string; accent?: boolean }> = [
  { text: "AI software" },
  { text: "built to ship", accent: true },
];

const FACTS = [
  { value: "22,950+", label: "shipwrecks mapped" },
  { value: "940+", label: "GitHub commits" },
  { value: "Top 450", label: "of 1,111 AI Congress teams" },
];

type HeroProps = {
  onNavigateSection: (id: string) => void;
  onOpenTelemetry: () => void;
  repoCount: number;
};

/**
 * Hero: kinetic display type (manual char-split, GSAP stagger) layered over
 * the scroll-scrubbed 3D BuildingScene. Pinned by App.tsx (100svh pin);
 * this component owns only the entrance + background parallax reveals.
 */
export function HeroSection({ onNavigateSection, onOpenTelemetry, repoCount }: HeroProps) {
  const reduceMotion = useReducedMotion();
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const ctx = gsap.context(() => {
      if (prefersReduced) {
        // Still frame: everything visible, no motion.
        return;
      }

      // Background parallax while scrolling out of the hero.
      gsap.to(root.querySelector(".hero-bg"), {
        yPercent: 14,
        ease: "none",
        scrollTrigger: { trigger: root, start: "top top", end: "bottom top", scrub: 0.6 },
      });
      gsap.to(root.querySelector(".hero-foreground"), {
        yPercent: -6,
        opacity: 0.65,
        ease: "none",
        scrollTrigger: { trigger: root, start: "top top", end: "bottom top", scrub: 0.6 },
      });

      // Entrance: staggered char reveal for the kinetic headline.
      const chars = root.querySelectorAll<HTMLElement>(".hero-char");
      gsap.fromTo(
        chars,
        { opacity: 0, y: 34, rotate: -4, transformOrigin: "0% 100%" },
        {
          opacity: 1,
          y: 0,
          rotate: 0,
          duration: 0.7,
          ease: "power3.out",
          stagger: 0.016,
        },
      );

      const stagger = (sel: string, delay = 0.35) =>
        gsap.from(root.querySelectorAll(sel), {
          opacity: 0,
          y: 14,
          duration: 0.55,
          ease: "power3.out",
          stagger: 0.09,
          delay,
        });
      stagger(".hero-eyebrow", 0.25);
      stagger(".hero-lead", 0.45);
      stagger(".hero-facts > div", 0.55);
      stagger(".hero-actions > *", 0.65);
      stagger(".terminal-card", 0.5);
    }, root);

    return () => ctx.revert();
  }, []);

  return (
    <section className="hero-3d" ref={rootRef} data-enter aria-label="Introduction">
      <div className="hero-bg">
        <BuildingScene />
      </div>

      <div className="hero-foreground">
        <div className="hero-copy">
          <span className="eyebrow hero-eyebrow">
            <span className="status-dot" aria-hidden="true" />
            Building AI systems · Dhaka, Bangladesh
          </span>

          <h1 className="hero-title" aria-label="AI software built to ship.">
            {HEADLINE.map((line, li) => (
              <span key={li} className="hero-line">
                {line.accent ? (
                  <span className="serif-accent" aria-hidden="true">
                    {line.text.split("").map((c, i) => (
                      <span key={i} className="hero-char">
                        {c === " " ? "\u00A0" : c}
                      </span>
                    ))}
                  </span>
                ) : (
                  <span aria-hidden="true">
                    {line.text.split("").map((c, i) => (
                      <span key={i} className="hero-char">
                        {c === " " ? "\u00A0" : c}
                      </span>
                    ))}
                  </span>
                )}
              </span>
            ))}
          </h1>

          <p className="hero-lead">
            Eshtiaq Ahmad — Software Engineering student at Daffodil International University building
            AI pipelines, 3D geospatial explorers, and TypeScript web apps in public.
          </p>

          <div className="hero-facts mono">
            {FACTS.map((f) => (
              <div key={f.label}>
                <strong>{f.value}</strong>
                <span>{f.label}</span>
              </div>
            ))}
          </div>

          <div className="hero-actions">
            <a
              className="btn btn-primary"
              href={LINKEDIN_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              Connect on LinkedIn <ArrowUpRight size={16} aria-hidden="true" />
            </a>
            <a
              className="btn btn-surface"
              href="#projects"
              onClick={(e) => {
                e.preventDefault();
                onNavigateSection("projects");
              }}
            >
              View live projects <ArrowUpRight size={16} aria-hidden="true" />
            </a>
            <CopyButton value={CONTACT_EMAIL} label="Copy email" copiedLabel="Email copied" />
          </div>
        </div>

        <div className="terminal-wrap hero-terminal">
          <div className="terminal-card" role="img" aria-label="Profile snippet: Software Engineering Student at Daffodil International University, focused on AI, data and Python">
            <div className="terminal-top">
              <span className="terminal-dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span className="mono">eshtiaq_ahmad.py</span>
              <span className="mono">PY 3.12</span>
            </div>
            <pre>
              <code>
                <span className="syntax-comment"># eshtiaq_ahmad.py</span>
                {"\n\n"}
                <span className="syntax-keyword">developer</span> = {"{"}
                {"\n"}
                {"  "}
                <span className="syntax-key">"role"</span>:{" "}
                <span className="syntax-string">"Software Engineering Student"</span>,{"\n"}
                {"  "}
                <span className="syntax-key">"focus"</span>: [
                <span className="syntax-string">"AI"</span>,{" "}
                <span className="syntax-string">"Data Science"</span>,{" "}
                <span className="syntax-string">"Python"</span>],{"\n"}
                {"  "}
                <span className="syntax-key">"university"</span>:{" "}
                <span className="syntax-string">"Daffodil International University"</span>,{"\n"}
                {"  "}
                <span className="syntax-key">"learning"</span>:{" "}
                <span className="syntax-bool">True</span>
                {"\n"}
                {"}"}
              </code>
            </pre>
            <div className="terminal-bottom mono">
              <span className="terminal-live-group">
                <i className="terminal-pulse" aria-hidden="true" />
                <span>Learning in public · {repoCount || "—"} repos synced</span>
              </span>
              <button
                type="button"
                className="terminal-diag-btn mono"
                onClick={onOpenTelemetry}
                aria-label="Open system diagnostics drawer"
              >
                <ShieldCheck size={12} aria-hidden="true" /> Diagnostics
              </button>
            </div>
          </div>
        </div>

      </div>

      {!reduceMotion ? (
        <div className="hero-scroll-cue mono" aria-hidden="true">
          <span>scroll</span>
          <i className="hero-scroll-line" />
        </div>
      ) : null}
    </section>
  );
}
