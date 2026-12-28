import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  Bookmark,
  Check,
  ChevronDown,
  Code2,
  Command,
  Cpu,
  ExternalLink,
  FolderGit2,
  Github,
  GraduationCap,
  Menu,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Star,
  Terminal,
  Users,
  X,
} from "lucide-react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion, useScroll, useSpring } from "motion/react";
import {
  clearCachedPortfolioProjects,
  formatRelativeUpdated,
  loadPortfolioProjects,
  type PortfolioProject,
} from "./lib/portfolio";
import { logger, setTelemetryConsent } from "./lib/observability/logger";
import { withSpan } from "./lib/observability/tracing";
import { adminSubmitLimiter, githubRefreshLimiter } from "./lib/security/rateLimiter";
import { sanitizeText, validateAdminSubmission, type AdminSubmissionInput } from "./lib/security/sanitize";
import { WorkspaceScene } from "./components/WorkspaceScene";
import { ArchitectureBeam } from "./components/ArchitectureBeam";
import { CredentialsRail } from "./components/CredentialsRail";
import {
  ConsentTrigger,
  CookieConsent,
  openConsentPreferences,
  readConsent,
  type ConsentPreferences,
} from "./components/CookieConsent";
import { PrivacyPolicyPage, TermsPage } from "./components/LegalPages";
import { CommandPalette, type CommandPaletteRoute } from "./components/CommandPalette";
import { CopyButton } from "./components/CopyButton";
import { TelemetryDrawer } from "./components/TelemetryDrawer";

const GITHUB_URL = "https://github.com/Eshtiaq-a";
const LINKEDIN_URL = "https://www.linkedin.com/in/eshtiaq-ahmad33/";
const X_URL = "https://x.com/Eshtiaqwho";
const CONTACT_EMAIL = "eshtiaqahmad14@gmail.com";
const CURATION_ENDPOINT = import.meta.env.VITE_CURATION_ENDPOINT as string | undefined;
const BOOKMARKS_KEY = "portfolio_saved_projects_v1";

type AppRoute = CommandPaletteRoute;

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

const NAV_ITEMS = [
  { id: "projects", label: "Projects" },
  { id: "systems", label: "Systems" },
  { id: "workspace", label: "Workspace" },
  { id: "credentials", label: "Credentials" },
  { id: "about", label: "About" },
  { id: "contact", label: "Contact" },
] as const;

const SKILL_GROUPS = [
  {
    icon: Code2,
    label: "Languages",
    state: "Daily use",
    items: "Python · TypeScript · C · C++ · SQL",
    detail: "Writing typed web interfaces, data ingestion scripts, and low-level fundamentals.",
  },
  {
    icon: Cpu,
    label: "AI & Data",
    state: "Building",
    items: "LLM Pipelines · NLP · Prompt Design · Geospatial Data",
    detail: "Shipping multi-provider inference fallbacks with NVIDIA NIM, Gemini, and Pandas.",
  },
  {
    icon: Server,
    label: "Full-Stack & Resilience",
    state: "Shipping",
    items: "Next.js 16 · React 19 · Supabase · Three.js · Security",
    detail: "Pairing PostgreSQL RLS, circuit breakers, rate limits, and clean UI states.",
  },
  {
    icon: Terminal,
    label: "Agent Systems",
    state: "Researching",
    items: "Sandboxed Agents · Ed25519 Verification · Stripe MPP",
    detail: "Testing verifiable tool marketplaces and multi-agent oversight workflows.",
  },
];

function resolveRouteFromPath(pathname: string): AppRoute {
  if (pathname === "/privacy") return "/privacy";
  if (pathname === "/terms") return "/terms";
  if (pathname === "/admin/submit") return "/admin/submit";
  return "/";
}

function readBookmarks(): string[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

function ProjectVisual({ project }: { project: PortfolioProject }) {
  const reduceMotion = useReducedMotion();

  if (project.visual === "stash") {
    return (
      <div className="visual visual-stash" role="img" aria-label="Stash Saver monthly savings goal preview">
        <div className="chart-label mono">Stash points · monthly goal</div>
        <div className="chart-value">
          72<span>%</span>
        </div>
        <div className="bar-track">
          <motion.span
            style={{ width: "72%", transformOrigin: "left" }}
            initial={reduceMotion ? false : { scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.65, ease: EASE_OUT }}
          />
        </div>
        <div className="chart-grid">
          {[28, 46, 36, 68, 52, 84, 72].map((height, i) => (
            <motion.i
              key={i}
              style={{ height: `${height}%`, transformOrigin: "bottom" }}
              initial={reduceMotion ? false : { scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ duration: 0.42, delay: i * 0.035, ease: EASE_OUT }}
            />
          ))}
        </div>
        <span className="visual-corner mono">BDT · USD · INR · SAR</span>
      </div>
    );
  }

  if (project.visual === "wreck") {
    return (
      <div className="visual visual-wreck" role="img" aria-label="Wreckship geospatial 3D globe preview">
        <div className="map-lines" />
        <div className="coordinate mono">
          41°43′N
          <br />
          12°29′E
        </div>
        <div className="map-pin" />
        <div className="wreck-caption mono">22,950+ records · WebGL globe</div>
      </div>
    );
  }

  const isClearCart = project.name.toLowerCase().includes("clear");
  const isGrok = project.name.toLowerCase().includes("grok");

  return (
    <div className="visual visual-code" role="img" aria-label={`${project.title} architecture preview`}>
      <div className="code-lines mono">
        {isClearCart ? (
          <>
            <span>
              <b>01</b> <em>pipeline</em>: <strong>"NVIDIA NIM → Gemini → Local"</strong>
            </span>
            <span>
              <b>02</b> <em>stack</em>: <strong>"Next.js 16 + Supabase RLS"</strong>
            </span>
            <span>
              <b>03</b> <em>region</em>: <strong>"Bangladesh surplus market"</strong>
            </span>
            <span>
              <b>04</b> <em>status</em>: <strong>"live @ clearcart.live"</strong>
            </span>
          </>
        ) : isGrok ? (
          <>
            <span>
              <b>01</b> <em>verify</em>: <strong>"Ed25519 JWS OfferManifest"</strong>
            </span>
            <span>
              <b>02</b> <em>sandbox</em>: <strong>"CreateOS locked egress"</strong>
            </span>
            <span>
              <b>03</b> <em>payment</em>: <strong>"HTTP 402 Stripe MPP"</strong>
            </span>
            <span>
              <b>04</b> <em>suite</em>: <strong>"Python E2E verified"</strong>
            </span>
          </>
        ) : (
          <>
            <span>
              <b>01</b> <em>repo</em>: <strong>"{project.name}"</strong>
            </span>
            <span>
              <b>02</b> <em>language</em>: <strong>"{project.language || "Software"}"</strong>
            </span>
            <span>
              <b>03</b> <em>stars</em>: <strong>{project.stars ?? 0}</strong>
            </span>
            <span>
              <b>04</b> <em>sync</em>: <strong>"GitHub public API"</strong>
            </span>
          </>
        )}
      </div>
      <span className="visual-corner mono">{project.language || "Open source"}</span>
    </div>
  );
}

function ProjectCard({
  project,
  index,
  total,
  bookmarked,
  onToggleBookmark,
}: {
  project: PortfolioProject;
  index: number;
  total: number;
  bookmarked: boolean;
  onToggleBookmark: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const reduceMotion = useReducedMotion();
  const cardRef = useRef<HTMLElement>(null);
  const indexLabel = String(index + 1).padStart(2, "0");
  const totalLabel = String(total).padStart(2, "0");
  const updated = formatRelativeUpdated(project.pushedAt || project.updatedAt);

  function handlePointerMove(e: React.PointerEvent<HTMLElement>) {
    if (reduceMotion || e.pointerType !== "mouse" || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    cardRef.current.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    cardRef.current.style.setProperty("--my", `${e.clientY - rect.top}px`);
  }

  return (
    <article
      ref={cardRef}
      id={`${project.name}-card`}
      className="project-card"
      onPointerMove={handlePointerMove}
    >
      <div className="project-info">
        <div className="project-meta-row mono">
          <span className="project-index">
            {indexLabel} / {totalLabel}
          </span>
          <div className="project-telemetry">
            {project.language ? <span className="project-lang-chip">{project.language}</span> : null}
            <span className="project-stat" aria-label={`${project.stars ?? 0} GitHub stars`}>
              <Star size={12} aria-hidden="true" /> {project.stars ?? 0}
            </span>
            {updated ? <span className="project-updated">Updated {updated}</span> : null}
          </div>
        </div>

        <h3>{project.title}</h3>
        <span className="project-tag mono">{project.tag}</span>
        <p>{project.description}</p>

        <div className="project-actions">
          {project.liveUrl ? (
            <a
              className="btn btn-primary"
              href={project.liveUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {project.visual === "wreck" ? "Open 3D globe" : "Open live app"}{" "}
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          ) : null}
          <a
            className="btn btn-surface"
            href={project.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            View source <Github size={14} aria-hidden="true" />
          </a>
          <button
            type="button"
            className="btn btn-plain"
            aria-expanded={expanded}
            aria-controls={`${project.id}-details`}
            onClick={() => setExpanded((prev) => !prev)}
          >
            {expanded ? "Hide architecture" : "Inspect architecture"}{" "}
            <ChevronDown
              size={14}
              aria-hidden="true"
              className={`chevron-icon ${expanded ? "is-rotated" : ""}`}
            />
          </button>
          <button
            type="button"
            className="btn-icon-bookmark"
            aria-pressed={bookmarked}
            aria-label={bookmarked ? `Remove ${project.title} from shortlist` : `Save ${project.title} to shortlist`}
            onClick={() => onToggleBookmark(project.id)}
          >
            {bookmarked ? (
              <Check size={15} aria-hidden="true" />
            ) : (
              <Bookmark size={15} aria-hidden="true" />
            )}
          </button>
        </div>

        <AnimatePresence initial={false}>
          {expanded ? (
            <motion.div
              id={`${project.id}-details`}
              className="project-drawer"
              initial={reduceMotion ? { opacity: 1 } : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
              transition={{ duration: 0.24, ease: EASE_OUT }}
            >
              <ul className="project-detail-list">
                {project.details.map((detail) => (
                  <li key={detail}>{detail}</li>
                ))}
              </ul>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      <div className="project-visual-wrap">
        <ProjectVisual project={project} />
      </div>
    </article>
  );
}

function ProjectSkeletonList() {
  return (
    <div className="project-list" aria-busy="true" aria-label="Loading live GitHub projects">
      {[0, 1, 2].map((idx) => (
        <div className="project-card skeleton-project-card" key={idx}>
          <div className="project-info">
            <div className="skeleton skeleton-pill" />
            <div className="skeleton skeleton-heading" />
            <div className="skeleton skeleton-sub" />
            <div className="skeleton skeleton-line" />
            <div className="skeleton skeleton-line skeleton-line-short" />
            <div className="skeleton-actions">
              <div className="skeleton skeleton-btn" />
              <div className="skeleton skeleton-btn" />
            </div>
          </div>
          <div className="project-visual-wrap">
            <div className="skeleton skeleton-visual" />
          </div>
        </div>
      ))}
    </div>
  );
}

function AdminSubmit({ onBack }: { onBack: () => void }) {
  const [status, setStatus] = useState<{ kind: "idle" | "optimistic" | "success" | "error"; message: string }>({
    kind: "idle",
    message: "",
  });
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof AdminSubmissionInput, string>>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});

    const rate = adminSubmitLimiter.consume("admin-submit");
    if (!rate.allowed) {
      const waitSec = Math.max(1, Math.ceil(rate.retryAfterMs / 1000));
      setStatus({
        kind: "error",
        message: `Rate limit active (${rate.limit}/min). Wait ${waitSec}s before trying again.`,
      });
      return;
    }

    const form = new FormData(event.currentTarget);
    const validation = validateAdminSubmission({
      sourceType: String(form.get("sourceType") ?? ""),
      sourceUrl: String(form.get("sourceUrl") ?? ""),
      description: String(form.get("description") ?? ""),
      honeypot: String(form.get("website") ?? ""),
    });

    if (!validation.ok) {
      setFieldErrors(validation.errors);
      setStatus({
        kind: "error",
        message: "Please fix the highlighted fields. Unsafe URLs or SQL/script patterns are blocked.",
      });
      const firstKey = Object.keys(validation.errors)[0];
      if (firstKey) {
        const el = event.currentTarget.elements.namedItem(firstKey) as HTMLElement | null;
        el?.focus();
      }
      return;
    }

    if (!CURATION_ENDPOINT) {
      setStatus({
        kind: "error",
        message:
          "Optional admin endpoint is not configured in this preview. Public GitHub repos sync automatically via GitHub Actions.",
      });
      return;
    }

    setIsSubmitting(true);
    setStatus({ kind: "optimistic", message: "Queued submission for server-side verification…" });

    const formEl = event.currentTarget;
    try {
      await withSpan("admin.submit_evidence", async (span) => {
        const response = await fetch(`${CURATION_ENDPOINT.replace(/\/$/, "")}/submissions`, {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            traceparent: span.traceparent,
          },
          body: JSON.stringify(validation.sanitized),
        });
        if (!response.ok) {
          throw new Error(`Endpoint responded with HTTP ${response.status}`);
        }
      });
      formEl.reset();
      setStatus({ kind: "success", message: "Submitted for private server-side evaluation." });
    } catch {
      setStatus({
        kind: "error",
        message: "Submission rolled back. Sign in as the portfolio admin and try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="admin-submit content-section">
      <div className="legal-top-bar">
        <button type="button" className="legal-back-btn" onClick={onBack}>
          ← Back to portfolio
        </button>
        <span className="mono legal-updated">Protected admin route · RLS enforced</span>
      </div>
      <div className="section-heading">
        <span className="section-number mono">Admin</span>
        <h1>
          Submit evidence<span>.</span>
        </h1>
      </div>
      <p className="admin-notice">
        Submissions are validated against SQL injection, SSRF, and rate limits before leaving the browser.
        Public GitHub repositories sync automatically via the repository workflow.
      </p>
      <form className="submission-form" onSubmit={submit} noValidate>
        {/* Honeypot anti-bot field */}
        <div className="sr-only" aria-hidden="true">
          <label htmlFor="admin-website">Leave blank</label>
          <input id="admin-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
        </div>

        <div className="form-field">
          <label htmlFor="admin-source-type">Source type</label>
          <select
            id="admin-source-type"
            name="sourceType"
            required
            defaultValue="project"
            aria-invalid={Boolean(fieldErrors.sourceType)}
            aria-describedby={fieldErrors.sourceType ? "err-sourceType" : undefined}
          >
            <option value="project">New project</option>
            <option value="linkedin_post">LinkedIn post</option>
            <option value="credential">Credential</option>
            <option value="achievement">Award or competition</option>
            <option value="publication">Publication</option>
          </select>
          {fieldErrors.sourceType ? (
            <p id="err-sourceType" className="field-error" role="alert">
              {fieldErrors.sourceType}
            </p>
          ) : null}
        </div>

        <div className="form-field">
          <label htmlFor="admin-source-url">Source URL</label>
          <input
            id="admin-source-url"
            name="sourceUrl"
            type="url"
            required
            placeholder="https://github.com/Eshtiaq-a/..."
            aria-invalid={Boolean(fieldErrors.sourceUrl)}
            aria-describedby={fieldErrors.sourceUrl ? "err-sourceUrl" : undefined}
          />
          {fieldErrors.sourceUrl ? (
            <p id="err-sourceUrl" className="field-error" role="alert">
              {fieldErrors.sourceUrl}
            </p>
          ) : null}
        </div>

        <div className="form-field">
          <label htmlFor="admin-description">Supporting description</label>
          <textarea
            id="admin-description"
            name="description"
            required
            rows={5}
            placeholder="Describe what this source verifies and include measurable evidence."
            aria-invalid={Boolean(fieldErrors.description)}
            aria-describedby={fieldErrors.description ? "err-description" : undefined}
          />
          {fieldErrors.description ? (
            <p id="err-description" className="field-error" role="alert">
              {fieldErrors.description}
            </p>
          ) : null}
        </div>

        <button className="btn btn-primary" type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Submitting…" : "Submit evidence"} <ArrowUpRight size={14} aria-hidden="true" />
        </button>

        {status.message ? (
          <p
            className={`admin-status mono admin-status-${status.kind}`}
            role={status.kind === "error" ? "alert" : "status"}
          >
            {status.message}
          </p>
        ) : null}
      </form>
    </section>
  );
}

function App() {
  const [route, setRoute] = useState<AppRoute>(() => resolveRouteFromPath(window.location.pathname));
  const [menuOpen, setMenuOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [telemetryOpen, setTelemetryOpen] = useState(false);
  const [consent, setConsent] = useState<ConsentPreferences | null>(() => readConsent());

  const [projects, setProjects] = useState<PortfolioProject[]>([]);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshNotice, setRefreshNotice] = useState<string>("");
  const [dataSource, setDataSource] = useState<"live" | "synced" | "fallback">("fallback");
  const [lastTraceId, setLastTraceId] = useState<string>("");

  const [searchQuery, setSearchQuery] = useState("");
  const [languageFilter, setLanguageFilter] = useState("All");
  const [savedOnly, setSavedOnly] = useState(false);
  const [bookmarks, setBookmarks] = useState<string[]>(() => readBookmarks());

  const mainRef = useRef<HTMLElement>(null);
  const reduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 220, damping: 32, restDelta: 0.001 });

  const cacheAllowed = consent ? consent.cache : true;
  const telemetryAllowed = consent ? consent.telemetry : false;

  useEffect(() => {
    setTelemetryConsent(telemetryAllowed);
  }, [telemetryAllowed]);

  useEffect(() => {
    const onPopState = () => {
      setRoute(resolveRouteFromPath(window.location.pathname));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [route]);

  const navigateRoute = useCallback((next: AppRoute) => {
    setMenuOpen(false);
    if (window.location.pathname !== next) {
      window.history.pushState({}, "", next);
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: "auto" });
    logger.info("router.navigate", { context: { route: next } });
    window.setTimeout(() => {
      mainRef.current?.focus({ preventScroll: true });
    }, 30);
  }, []);

  const navigateSection = useCallback(
    (sectionId: string) => {
      setMenuOpen(false);
      if (route !== "/") {
        window.history.pushState({}, "", `/#${sectionId}`);
        setRoute("/");
        window.setTimeout(() => {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
        }, 120);
        return;
      }
      document.getElementById(sectionId)?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
    },
    [route, reduceMotion],
  );

  const fetchProjects = useCallback(
    async (forceRefresh = false, signal?: AbortSignal) => {
      if (forceRefresh) {
        const rate = githubRefreshLimiter.consume("portfolio-refresh");
        if (!rate.allowed) {
          const waitSec = Math.max(1, Math.ceil(rate.retryAfterMs / 1000));
          setRefreshNotice(`Rate limit active — retry in ${waitSec}s`);
          return;
        }
        setIsRefreshing(true);
        setRefreshNotice("Syncing live GitHub repositories…");
      }

      try {
        const result = await loadPortfolioProjects({
          forceRefresh,
          allowCache: cacheAllowed,
          signal,
        });
        setProjects(result.projects);
        setDataSource(result.source);
        setLastTraceId(result.traceId);
        setLoadState("ready");
        if (forceRefresh) {
          setRefreshNotice(
            result.source === "live"
              ? `Synced ${result.projects.length} live repositories`
              : `Loaded ${result.projects.length} projects via ${result.source} fallback`,
          );
        }
      } catch (err) {
        if ((err as DOMException)?.name === "AbortError") return;
        setLoadState("error");
        setRefreshNotice("Upstream unavailable — circuit breaker active.");
      } finally {
        setIsRefreshing(false);
      }
    },
    [cacheAllowed],
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchProjects(false, controller.signal);
    return () => controller.abort();
  }, [fetchProjects]);

  const handleConsentChange = useCallback((prefs: ConsentPreferences) => {
    setConsent(prefs);
    setTelemetryConsent(prefs.telemetry);
    if (!prefs.cache) {
      clearCachedPortfolioProjects();
    }
  }, []);

  const toggleBookmark = useCallback((id: string) => {
    setBookmarks((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const languages = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of projects) {
      if (p.language) counts.set(p.language, (counts.get(p.language) ?? 0) + 1);
    }
    return ["All", ...Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).map(([lang]) => lang)];
  }, [projects]);

  const sanitizedSearch = useMemo(() => sanitizeText(searchQuery, 80).toLowerCase(), [searchQuery]);

  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      if (savedOnly && !bookmarks.includes(p.id)) return false;
      if (languageFilter !== "All" && p.language !== languageFilter) return false;
      if (!sanitizedSearch) return true;
      const haystack = `${p.title} ${p.name} ${p.tag} ${p.description} ${p.language || ""}`.toLowerCase();
      return haystack.includes(sanitizedSearch);
    });
  }, [projects, savedOnly, bookmarks, languageFilter, sanitizedSearch]);

  const resetFilters = () => {
    setSearchQuery("");
    setLanguageFilter("All");
    setSavedOnly(false);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="site-shell">
        <motion.div className="scroll-progress" style={{ scaleX: smoothProgress }} aria-hidden="true" />

        <header className="nav-wrap">
          <nav className="nav-bar" aria-label="Primary navigation">
            <a className="skip-link" href="#main-content">
              Skip to content
            </a>

            <a
              className="brand"
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigateRoute("/");
              }}
            >
              Eshtiaq Ahmad <span>AI Engineer in Progress</span>
            </a>

            <div className="nav-links">
              {NAV_ITEMS.map((item) => (
                <a
                  key={item.id}
                  href={`/#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    navigateSection(item.id);
                  }}
                >
                  {item.label}
                </a>
              ))}
            </div>

            <div className="nav-actions">
              <button
                type="button"
                className="nav-cmd-btn mono"
                onClick={() => setCmdOpen(true)}
                aria-label="Open quick navigation palette"
              >
                <Command size={13} aria-hidden="true" />
                <span>K</span>
              </button>
              <a
                className="btn btn-primary nav-cta"
                href={LINKEDIN_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                Connect on LinkedIn <ArrowUpRight size={15} aria-hidden="true" />
              </a>
              <button
                type="button"
                className="menu-toggle"
                onClick={() => setMenuOpen((open) => !open)}
                aria-label={menuOpen ? "Close menu" : "Open menu"}
                aria-expanded={menuOpen}
                aria-controls="mobile-nav-panel"
              >
                {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
              </button>
            </div>
          </nav>

          <AnimatePresence>
            {menuOpen ? (
              <motion.div
                id="mobile-nav-panel"
                className="mobile-menu-panel"
                initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={{ duration: 0.18, ease: EASE_OUT }}
              >
                {NAV_ITEMS.map((item) => (
                  <a
                    key={item.id}
                    href={`/#${item.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateSection(item.id);
                    }}
                  >
                    {item.label}
                  </a>
                ))}
                <button
                  type="button"
                  className="mobile-menu-action"
                  onClick={() => {
                    setMenuOpen(false);
                    setTelemetryOpen(true);
                  }}
                >
                  System diagnostics
                </button>
                <a
                  className="mobile-connect"
                  href={LINKEDIN_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMenuOpen(false)}
                >
                  Connect on LinkedIn <ArrowUpRight size={15} aria-hidden="true" />
                </a>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </header>

        <main id="main-content" ref={mainRef} tabIndex={-1}>
          <AnimatePresence
            mode="wait"
            onExitComplete={() => {
              window.scrollTo({ top: 0, behavior: "auto" });
            }}
          >
            {route === "/privacy" ? (
              <motion.div
                key="privacy"
                initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={{ duration: 0.22, ease: EASE_OUT }}
              >
                <PrivacyPolicyPage
                  onBack={() => navigateRoute("/")}
                  onOpenConsent={openConsentPreferences}
                />
              </motion.div>
            ) : route === "/terms" ? (
              <motion.div
                key="terms"
                initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={{ duration: 0.22, ease: EASE_OUT }}
              >
                <TermsPage onBack={() => navigateRoute("/")} />
              </motion.div>
            ) : route === "/admin/submit" ? (
              <motion.div
                key="admin"
                initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={{ duration: 0.22, ease: EASE_OUT }}
              >
                <AdminSubmit onBack={() => navigateRoute("/")} />
              </motion.div>
            ) : (
              <motion.div
                key="home"
                initial={reduceMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                {/* HERO */}
                <section className="hero section-grid" data-enter>
                  <div className="hero-copy">
                    <motion.div
                      className="eyebrow"
                      initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.45, ease: EASE_OUT }}
                    >
                      <span className="status-dot" aria-hidden="true" />
                      <span>Building AI systems · Dhaka, Bangladesh</span>
                    </motion.div>

                    <motion.h1
                      initial={reduceMotion ? false : { opacity: 0, y: 18 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.55, delay: 0.06, ease: EASE_OUT }}
                    >
                      AI software
                      <br />
                      built to <em className="serif-accent">ship.</em>
                    </motion.h1>

                    <motion.p
                      className="hero-lead"
                      initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.48, delay: 0.14, ease: EASE_OUT }}
                    >
                      Eshtiaq Ahmad — Software Engineering student at Daffodil International University
                      building AI pipelines, 3D geospatial explorers, and TypeScript web apps in public.
                    </motion.p>

                    <motion.div
                      className="hero-facts mono"
                      initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.48, delay: 0.2, ease: EASE_OUT }}
                    >
                      <div>
                        <strong>22,950+</strong>
                        <span>shipwrecks mapped</span>
                      </div>
                      <div>
                        <strong>940+</strong>
                        <span>GitHub commits</span>
                      </div>
                      <div>
                        <strong>Top 450</strong>
                        <span>of 1,111 AI Congress teams</span>
                      </div>
                    </motion.div>

                    <motion.div
                      className="hero-actions"
                      initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.48, delay: 0.26, ease: EASE_OUT }}
                    >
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
                          navigateSection("projects");
                        }}
                      >
                        View live projects <ArrowUpRight size={16} aria-hidden="true" />
                      </a>
                      <CopyButton
                        value={CONTACT_EMAIL}
                        label="Copy email"
                        copiedLabel="Email copied"
                      />
                    </motion.div>
                  </div>

                  <motion.div
                    className="terminal-wrap"
                    initial={reduceMotion ? false : { opacity: 0, y: 20, scale: 0.985 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.6, delay: 0.16, ease: EASE_OUT }}
                  >
                    <div className="terminal-card">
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
                          <span>Learning in public · {projects.length || "—"} repos synced</span>
                        </span>
                        <button
                          type="button"
                          className="terminal-diag-btn mono"
                          onClick={() => setTelemetryOpen(true)}
                        >
                          <ShieldCheck size={12} aria-hidden="true" /> Diagnostics
                        </button>
                      </div>
                    </div>
                  </motion.div>
                </section>

                {/* SECTION 1: LIVE PROJECTS */}
                <section id="projects" className="content-section">
                  <div className="section-heading">
                    <div>
                      <span className="section-number mono">01 · Projects</span>
                      <h2>
                        Live GitHub work<span>.</span>
                      </h2>
                    </div>
                    <p className="section-lead">
                      {loadState === "loading"
                        ? "Syncing public repositories from GitHub…"
                        : `${projects.length} public projects synced via ${
                            dataSource === "live"
                              ? "live GitHub API"
                              : dataSource === "synced"
                                ? "CI snapshot"
                                : "verified fallback"
                          }.`}
                    </p>
                  </div>

                  <div className="projects-toolbar">
                    <div className="projects-search-wrap">
                      <Search size={16} className="projects-search-icon" aria-hidden="true" />
                      <input
                        id="project-search"
                        name="project-search"
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Filter by project, stack, or keyword"
                        aria-label="Filter projects by name, stack, or keyword"
                        className="projects-search-input"
                      />
                    </div>

                    <div className="projects-filter-row" role="group" aria-label="Filter projects by programming language">
                      {languages.map((lang) => (
                        <button
                          key={lang}
                          type="button"
                          aria-pressed={languageFilter === lang}
                          className="filter-pill mono"
                          data-active={languageFilter === lang}
                          onClick={() => setLanguageFilter(lang)}
                        >
                          {lang}
                        </button>
                      ))}
                      <button
                        type="button"
                        className="filter-pill mono"
                        data-active={savedOnly}
                        aria-pressed={savedOnly}
                        onClick={() => setSavedOnly((prev) => !prev)}
                      >
                        Saved ({bookmarks.length})
                      </button>
                    </div>

                    <button
                      type="button"
                      className="btn btn-surface refresh-sync-btn"
                      onClick={() => void fetchProjects(true)}
                      disabled={isRefreshing}
                    >
                      <RefreshCw size={14} className={isRefreshing ? "spin" : ""} aria-hidden="true" />
                      {isRefreshing ? "Syncing…" : "Sync GitHub"}
                    </button>
                  </div>

                  {refreshNotice ? (
                    <p className="sync-notice mono" role="status" aria-live="polite">
                      {refreshNotice}
                      {lastTraceId ? ` · trace ${lastTraceId.slice(0, 10)}` : ""}
                    </p>
                  ) : null}

                  {loadState === "loading" ? (
                    <ProjectSkeletonList />
                  ) : loadState === "error" && projects.length === 0 ? (
                    <div className="empty-state" role="alert">
                      <FolderGit2 size={28} aria-hidden="true" />
                      <h3>Could not reach GitHub right now</h3>
                      <p>
                        The upstream circuit breaker tripped to protect page speed. Retry syncing or open the
                        GitHub profile directly.
                      </p>
                      <div className="empty-state-actions">
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => void fetchProjects(true)}
                        >
                          Retry sync
                        </button>
                        <a
                          className="btn btn-surface"
                          href={GITHUB_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Open GitHub profile <ExternalLink size={14} aria-hidden="true" />
                        </a>
                      </div>
                    </div>
                  ) : filteredProjects.length === 0 ? (
                    <div className="empty-state" role="status">
                      <Search size={26} aria-hidden="true" />
                      <h3>No projects match your filter</h3>
                      <p>
                        {savedOnly
                          ? "You have not bookmarked any projects matching this filter yet."
                          : `Nothing matched "${sanitizedSearch || languageFilter}". Reset filters to inspect all ${projects.length} synced projects.`}
                      </p>
                      <div className="empty-state-actions">
                        <button type="button" className="btn btn-primary" onClick={resetFilters}>
                          Reset filters
                        </button>
                        <a
                          className="btn btn-surface"
                          href={GITHUB_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Browse all repos <ExternalLink size={14} aria-hidden="true" />
                        </a>
                      </div>
                    </div>
                  ) : (
                    <div className="project-list">
                      {filteredProjects.map((project, index) => (
                        <ProjectCard
                          key={project.id || project.sourceUrl}
                          project={project}
                          index={index}
                          total={filteredProjects.length}
                          bookmarked={bookmarks.includes(project.id)}
                          onToggleBookmark={toggleBookmark}
                        />
                      ))}
                    </div>
                  )}
                </section>

                {/* SECTION 2: SYSTEMS & TOOLKIT */}
                <section id="systems" className="content-section">
                  <div className="section-heading">
                    <div>
                      <span className="section-number mono">02 · Systems</span>
                      <h2>
                        AI &amp; web architecture<span>.</span>
                      </h2>
                    </div>
                    <p className="section-lead">
                      How data pipelines, multi-provider AI fallbacks, and web interfaces connect.
                    </p>
                  </div>

                  <ArchitectureBeam />

                  <div className="skill-grid">
                    {SKILL_GROUPS.map((skill) => (
                      <article key={skill.label} className="skill-card">
                        <div className="skill-card-top">
                          <skill.icon size={20} strokeWidth={1.6} aria-hidden="true" />
                          <span className="mono">{skill.state}</span>
                        </div>
                        <span className="skill-label mono">{skill.label}</span>
                        <h3>{skill.items}</h3>
                        <p>{skill.detail}</p>
                      </article>
                    ))}
                  </div>
                </section>

                {/* SECTION 3: PIXEL WORKSPACE */}
                <section id="workspace" className="content-section">
                  <div className="section-heading">
                    <div>
                      <span className="section-number mono">03 · Workspace</span>
                      <h2>
                        Live commit desk<span>.</span>
                      </h2>
                    </div>
                    <p className="section-lead">
                      Automated daily from the GitHub profile generator — lighting adapts to your local clock.
                    </p>
                  </div>
                  <WorkspaceScene />
                </section>

                {/* SECTION 4: CREDENTIALS & MILESTONES (HORIZONTAL RAIL) */}
                <section id="credentials" className="content-section">
                  <div className="section-heading">
                    <div>
                      <span className="section-number mono">04 · Credentials</span>
                      <h2>
                        Certifications &amp; milestones<span>.</span>
                      </h2>
                    </div>
                    <p className="section-lead">
                      Verified learning from NASA, OpenAI, Microsoft, Google, and Dhaka competitions.
                    </p>
                  </div>
                  <CredentialsRail />
                </section>

                {/* SECTION 5: ABOUT & COMMUNITY */}
                <section id="about" className="content-section">
                  <div className="section-heading">
                    <div>
                      <span className="section-number mono">05 · About</span>
                      <h2>
                        Engineering &amp; community<span>.</span>
                      </h2>
                    </div>
                    <p className="section-lead">
                      Computer Software Engineering at DIU (2026–2030) · Dhaka, Bangladesh.
                    </p>
                  </div>

                  <div className="about-grid">
                    <div className="about-copy">
                      <p className="lead">
                        I am Eshtiaq Ahmad, a Software Engineering student at Daffodil International
                        University. I design, code, and operate my projects end to end — from Python data
                        pipelines to live web deployments.
                      </p>
                      <p>
                        Outside coursework, I help organize events and coordinate teams with the DIU Data
                        Science Club and Marketing Club, connecting students with hands-on projects,
                        hackathons, and engineering communities across Dhaka.
                      </p>
                      <div className="about-highlights">
                        <div className="about-highlight-item">
                          <Users size={18} aria-hidden="true" />
                          <span>Active organizer · DIU Data Science Club &amp; Marketing Club</span>
                        </div>
                        <div className="about-highlight-item">
                          <GraduationCap size={18} aria-hidden="true" />
                          <span>B.Sc. in Software Engineering · Daffodil International University</span>
                        </div>
                      </div>
                    </div>

                    <div className="focus-panel">
                      <div className="focus-icon" aria-hidden="true">
                        <Cpu size={22} />
                      </div>
                      <span className="mono">Current engineering focus</span>
                      <h3>
                        Reliable software meets
                        <br />
                        applied AI.
                      </h3>
                      <ul>
                        <li>Python data engineering, NLP, and LLM tooling</li>
                        <li>Multi-provider AI inference with safe fallback paths</li>
                        <li>Accessible, fast TypeScript and WebGL interfaces</li>
                        <li>Open-source datasets and student developer events</li>
                      </ul>
                    </div>
                  </div>
                </section>

                {/* SECTION 6: CONTACT CLOSE */}
                <section id="contact" className="contact-section">
                  <div className="contact-glow" aria-hidden="true" />
                  <div className="contact-inner">
                    <span className="section-number mono">06 · Contact</span>
                    <h2>
                      Build something useful
                      <br />
                      <em className="serif-accent">together.</em>
                    </h2>
                    <p>
                      Open to AI engineering collaborations, hackathons, student tech events, and software
                      opportunities.
                    </p>
                    <div className="hero-actions contact-actions">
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
                        href={GITHUB_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        View GitHub <Github size={16} aria-hidden="true" />
                      </a>
                      <CopyButton
                        value={CONTACT_EMAIL}
                        label={CONTACT_EMAIL}
                        copiedLabel="Email copied"
                      />
                    </div>
                  </div>
                </section>
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        <footer className="site-footer">
          <div className="footer-brand">
            <strong>Eshtiaq Ahmad</strong>
            <span>Software Engineering Student · Dhaka, Bangladesh</span>
          </div>

          <div className="footer-links" aria-label="Legal and diagnostics">
            <button
              type="button"
              className="footer-link-btn"
              onClick={() => navigateRoute("/privacy")}
            >
              Privacy Policy
            </button>
            <button
              type="button"
              className="footer-link-btn"
              onClick={() => navigateRoute("/terms")}
            >
              Terms &amp; Conditions
            </button>
            <ConsentTrigger label="Cookie settings" />
            <button
              type="button"
              className="footer-link-btn"
              onClick={() => setTelemetryOpen(true)}
            >
              <Activity size={13} aria-hidden="true" /> Diagnostics
            </button>
          </div>

          <div className="footer-right">
            <span className="mono footer-year">© 2026 Eshtiaq Ahmad</span>
            <div className="socials">
              <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" aria-label="GitHub profile">
                <Github size={17} aria-hidden="true" />
              </a>
              <a href={LINKEDIN_URL} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn profile">
                <ArrowUpRight size={17} aria-hidden="true" />
              </a>
              <a href={X_URL} target="_blank" rel="noopener noreferrer" aria-label="X profile">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </a>
            </div>
          </div>
        </footer>

        <CookieConsent
          onNavigateLegal={(page) => navigateRoute(page === "privacy" ? "/privacy" : "/terms")}
          onConsentChange={handleConsentChange}
        />

        <CommandPalette
          open={cmdOpen}
          onClose={() => setCmdOpen(false)}
          onToggle={() => setCmdOpen((prev) => !prev)}
          projects={projects.map((p) => ({
            id: p.id,
            title: p.title,
            sourceUrl: p.sourceUrl,
            liveUrl: p.liveUrl,
            tag: p.tag,
          }))}
          onNavigateSection={navigateSection}
          onNavigateRoute={navigateRoute}
          onOpenTelemetry={() => setTelemetryOpen(true)}
        />

        <TelemetryDrawer
          open={telemetryOpen}
          onClose={() => setTelemetryOpen(false)}
          telemetryEnabled={telemetryAllowed}
        />
      </div>
    </MotionConfig>
  );
}

export default App;
