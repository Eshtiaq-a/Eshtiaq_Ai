import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { Award, BadgeCheck, ChevronLeft, ChevronRight } from "lucide-react";

export type CredentialCategory = "milestone" | "certification";

export type CredentialItem = {
  id: string;
  category: CredentialCategory;
  title: string;
  organization: string;
  detail: string;
  date: string;
};

export const CREDENTIALS: ReadonlyArray<CredentialItem> = [
  {
    id: "ai-builders-congress-2026",
    category: "milestone",
    title: "International AI Builders Congress 2026 — Finalist",
    organization: "Team Lead & Full-Stack · CommerceSphere AI",
    detail: "Selected from 1,111 teams into 450 finalists",
    date: "2026",
  },
  {
    id: "spacexai-grok-hackathon-2026",
    category: "milestone",
    title: "SpaceXAI Grok Bot Hackathon",
    organization: "DevChangeMakers · Dhaka",
    detail: "Built verifiable pay-per-call AI agent gateway with Stripe MPP",
    date: "Nov 2026",
  },
  {
    id: "diu-clubs-2026",
    category: "milestone",
    title: "DIU Data Science & Marketing Clubs",
    organization: "Daffodil International University",
    detail: "Organizing student tech events, workshops, and team coordination",
    date: "2026",
  },
  {
    id: "nasa-open-science-101",
    category: "certification",
    title: "NASA Open Science 101",
    organization: "NASA",
    detail: "Open Science & Research Data",
    date: "Dec 2026",
  },
  {
    id: "openai-ai-foundations",
    category: "certification",
    title: "AI Foundations",
    organization: "OpenAI",
    detail: "Credential ID 201293611",
    date: "Nov 2026",
  },
  {
    id: "microsoft-linkedin-genai",
    category: "certification",
    title: "Career Essentials in Generative AI",
    organization: "Microsoft & LinkedIn",
    detail: "Prompt Engineering & GenAI",
    date: "Sep 2026",
  },
  {
    id: "google-responsible-ai-cloud",
    category: "certification",
    title: "Responsible AI with Google Cloud",
    organization: "Google",
    detail: "Applied AI Principles",
    date: "Sep 2026",
  },
  {
    id: "nasa-arset-remote-sensing",
    category: "certification",
    title: "Fundamentals of Remote Sensing",
    organization: "NASA ARSET",
    detail: "Geospatial & Earth Observation",
    date: "Sep 2026",
  },
  {
    id: "google-intro-responsible-ai",
    category: "certification",
    title: "Introduction to Responsible AI",
    organization: "Google",
    detail: "AI Safety & Governance",
    date: "Aug 2026",
  },
];

type FilterValue = "all" | "certification" | "milestone";

const FILTERS: ReadonlyArray<{ value: FilterValue; label: string }> = [
  { value: "all", label: "All" },
  { value: "certification", label: "Certifications" },
  { value: "milestone", label: "Milestones" },
];

export type CredentialsRailProps = {
  className?: string;
};

export function CredentialsRail({ className = "" }: CredentialsRailProps) {
  const railRef = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();
  const [filter, setFilter] = useState<FilterValue>("all");
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const visibleItems = useMemo(() => {
    if (filter === "all") return CREDENTIALS;
    return CREDENTIALS.filter((item) => item.category === filter);
  }, [filter]);

  const counts = useMemo(() => {
    const certification = CREDENTIALS.filter((c) => c.category === "certification").length;
    const milestone = CREDENTIALS.filter((c) => c.category === "milestone").length;
    return { all: CREDENTIALS.length, certification, milestone };
  }, []);

  const syncScrollState = useCallback(() => {
    const el = railRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(maxScroll - el.scrollLeft > 4);
  }, []);

  useEffect(() => {
    const el = railRef.current;
    if (!el) return;

    syncScrollState();

    const onScroll = () => syncScrollState();
    el.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", syncScrollState);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(() => syncScrollState());
      observer.observe(el);
    }

    return () => {
      el.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", syncScrollState);
      observer?.disconnect();
    };
  }, [syncScrollState, visibleItems.length]);

  const scrollByCard = useCallback(
    (direction: -1 | 1) => {
      const el = railRef.current;
      if (!el) return;

      const firstCard = el.querySelector<HTMLElement>(".credential-card");
      const computedStyle = window.getComputedStyle(el);
      const gap = parseFloat(computedStyle.columnGap || computedStyle.gap || "16") || 16;
      const step = firstCard ? firstCard.getBoundingClientRect().width + gap : el.clientWidth * 0.8;

      el.scrollBy({
        left: direction * step,
        behavior: prefersReduced ? "auto" : "smooth",
      });
    },
    [prefersReduced]
  );

  function handleFilterChange(nextFilter: FilterValue) {
    setFilter(nextFilter);
    const el = railRef.current;
    if (el) {
      el.scrollTo({ left: 0, behavior: prefersReduced ? "auto" : "smooth" });
    }
  }

  function handleRailKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      scrollByCard(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      scrollByCard(-1);
    } else if (event.key === "Home") {
      event.preventDefault();
      railRef.current?.scrollTo({ left: 0, behavior: prefersReduced ? "auto" : "smooth" });
    } else if (event.key === "End") {
      event.preventDefault();
      const el = railRef.current;
      if (el) {
        el.scrollTo({ left: el.scrollWidth, behavior: prefersReduced ? "auto" : "smooth" });
      }
    }
  }

  return (
    <div className={`credentials-rail-wrap ${className}`.trim()}>
      <div className="credentials-rail-header">
        <div
          className="credentials-filter-group"
          role="group"
          aria-label="Filter credentials and milestones"
        >
          {FILTERS.map((option) => {
            const active = filter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                className="credentials-filter-pill"
                data-active={active ? "true" : "false"}
                aria-pressed={active}
                onClick={() => handleFilterChange(option.value)}
              >
                <span>{option.label}</span>
                <span className="credentials-filter-count" aria-hidden="true">
                  {counts[option.value]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="credentials-rail-controls">
          <button
            type="button"
            className="credentials-nav-btn"
            aria-label="Scroll credentials left"
            disabled={!canScrollLeft}
            onClick={() => scrollByCard(-1)}
          >
            <ChevronLeft size={18} strokeWidth={2} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="credentials-nav-btn"
            aria-label="Scroll credentials right"
            disabled={!canScrollRight}
            onClick={() => scrollByCard(1)}
          >
            <ChevronRight size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        ref={railRef}
        className="credentials-rail"
        tabIndex={0}
        role="region"
        aria-label="Verified credentials and milestones rail. Use left and right arrow keys to scroll."
        onKeyDown={handleRailKeyDown}
        data-lenis-prevent
      >
        {visibleItems.map((item) => (
          <article
            key={item.id}
            className="credential-card"
            data-category={item.category}
          >
            <div className="credential-card-top">
              <span className="credential-badge">
                {item.category === "milestone" ? (
                  <Award size={14} strokeWidth={1.85} aria-hidden="true" />
                ) : (
                  <BadgeCheck size={14} strokeWidth={1.85} aria-hidden="true" />
                )}
                <span>{item.category === "milestone" ? "Milestone" : "Certification"}</span>
              </span>
              <time className="credential-date">{item.date}</time>
            </div>

            <h3 className="credential-title">{item.title}</h3>
            <p className="credential-org">{item.organization}</p>
            <p className="credential-detail">{item.detail}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
