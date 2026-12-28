import { logger } from "./observability/logger";
import { withSpan } from "./observability/tracing";
import { CircuitBreaker } from "./resilience/circuitBreaker";
import { LoadBalancer } from "./resilience/loadBalancer";

export type ProjectVisual = "stash" | "wreck" | "code";

export type PortfolioProject = {
  id: string;
  name: string;
  title: string;
  tag: string;
  description: string;
  liveUrl: string;
  sourceUrl: string;
  visual: ProjectVisual;
  details: string[];
  language?: string;
  stars?: number;
  forks?: number;
  topics?: string[];
  updatedAt?: string;
  pushedAt?: string;
  featured?: boolean;
  score?: number;
  evidence?: string[];
};

export type PortfolioPayload = {
  generatedAt: string;
  username: string;
  count: number;
  projects: PortfolioProject[];
};

const GITHUB_USER = "Eshtiaq-a";
const GITHUB_CACHE_KEY = `portfolio_github_repos_${GITHUB_USER}_v3`;
const GITHUB_CACHE_TTL_MS = 15 * 60 * 1000;

type CachedProjects = {
  projects: PortfolioProject[];
  fetchedAt: number;
};

const FEATURED: Record<string, Partial<PortfolioProject> & { sortPriority?: number }> = {
  Wrechship: {
    title: "Wreckship — 3D Maritime Disaster Globe",
    tag: "THREE.JS · PYTHON · GEOSPATIAL",
    description:
      "Interactive 3D WebGL globe mapping 22,950+ documented shipwrecks and maritime incidents with category filters, coordinates, and open data exports.",
    liveUrl: "https://www.wreckship.me/",
    visual: "wreck",
    details: [
      "22,950+ documented shipwreck and maritime disaster records from 1742 through 2026",
      "Interactive Three.js WebGL globe with category, year, and 'On This Day' filters",
      "Python ingestion, cleaning, and validation pipelines with CSV/JSON exports",
      "Public explorer website and dataset API built for researchers and developers",
    ],
    featured: true,
    sortPriority: 10,
  },
  "Clear-Cart": {
    title: "Clear-Cart — AI Surplus Marketplace",
    tag: "NEXT.JS 16 · SUPABASE · NVIDIA NIM · GEMINI",
    description:
      "AI-assisted clearance marketplace for surplus and near-expiry products in Bangladesh, with verified sellers, expiry countdowns, and automated pricing narration.",
    liveUrl: "https://www.clearcart.live/",
    visual: "code",
    details: [
      "Dual-provider AI pipeline: NVIDIA NIM primary with Google Gemini and deterministic local fallback",
      "Next.js 16 App Router, React 19, TypeScript, Tailwind CSS, and Supabase RLS",
      "Seller workspaces, expiry countdowns, and food-waste impact tracking",
    ],
    featured: true,
    sortPriority: 20,
  },
  "Clear-Cut-": {
    title: "Clear-Cart — AI Surplus Marketplace",
    tag: "NEXT.JS 16 · SUPABASE · NVIDIA NIM · GEMINI",
    description:
      "AI-assisted clearance marketplace for surplus and near-expiry products in Bangladesh, with verified sellers, expiry countdowns, and automated pricing narration.",
    liveUrl: "https://www.clearcart.live/",
    visual: "code",
    details: [
      "Dual-provider AI pipeline: NVIDIA NIM primary with Google Gemini and deterministic local fallback",
      "Next.js 16 App Router, React 19, TypeScript, Tailwind CSS, and Supabase RLS",
      "Seller workspaces, expiry countdowns, and food-waste impact tracking",
    ],
    featured: true,
    sortPriority: 20,
  },
  "grok-bot-hackathon": {
    title: "Grok Bot Hackathon — Pay-per-call Agent Gateway",
    tag: "TYPESCRIPT · CREATEOS · STRIPE MPP",
    description:
      "Verifiable pay-per-call AI agent tool marketplace where buyers verify Ed25519 manifests and sandbox isolation before paying via HTTP 402 Stripe Machine Payments.",
    visual: "code",
    details: [
      "Seller, buyer, and gateway agents with Ed25519 JWS OfferManifest verification",
      "CreateOS sandbox egress hardening and HTTP 402 Stripe MPP test-mode flow",
      "Python end-to-end verification suite covering trust checks and execution",
    ],
    featured: true,
    sortPriority: 30,
  },
  "stash-money-manager": {
    title: "Stash Saver — Student Money Manager",
    tag: "NEXT.JS 16 · TYPESCRIPT · SUPABASE",
    description:
      "Student personal finance application with one-tap expense logging, daily limits, gamified Stash Points, and multi-currency tracking across BDT, USD, INR, and SAR.",
    liveUrl: "https://stash-saver.vercel.app/",
    visual: "stash",
    details: [
      "One-tap Quick-Log cards for food, transport, shopping, and daily essentials",
      "Personal daily limits, monthly budgets, and 1-point-per-saved-taka Stash Points",
      "Multi-currency support for BDT, USD, INR, and SAR with Supabase OAuth",
    ],
    featured: true,
    sortPriority: 40,
  },
};

const EXCLUDE_NAMES = new Set([
  GITHUB_USER.toLowerCase(),
  "portfolio-main",
  "portfolio",
  "eshtiaq_ai",
  "eshtiaq-ai",
  "test",
]);
const EXCLUDE_PATTERNS = [
  /^assignment[_-]?\d*$/i,
  /practice/i,
  /homework/i,
  /tutorial[-_]?clone/i,
  /^test[-_]/i,
  /[-_]test$/i,
  /portfolio/i,
];

type GhRepo = {
  id: number;
  name: string;
  description: string | null;
  html_url: string;
  homepage: string | null;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  topics?: string[];
  fork: boolean;
  archived: boolean;
  private?: boolean;
  updated_at: string;
  pushed_at: string;
  created_at: string;
};

function shouldExclude(repo: GhRepo) {
  if (repo.fork || repo.archived || repo.private) return true;
  if (EXCLUDE_NAMES.has(repo.name.toLowerCase())) return true;
  return EXCLUDE_PATTERNS.some((re) => re.test(repo.name));
}

function scoreRepo(repo: GhRepo) {
  let score = 50;
  if (repo.homepage) score += 20;
  if (repo.description && repo.description.trim().length > 20) score += 15;
  if (repo.stargazers_count > 0) score += Math.min(repo.stargazers_count * 3, 15);
  if (repo.forks_count > 0) score += 5;
  if (repo.topics?.length) score += Math.min(repo.topics.length * 2, 8);
  if (repo.language) score += 15;
  if (FEATURED[repo.name]) score = Math.max(score, 90);
  return Math.min(score, 100);
}

function mapRepo(repo: GhRepo): PortfolioProject & { sortPriority: number; decision: string } {
  const featured = FEATURED[repo.name] || {};
  const score = scoreRepo(repo);
  const decision = "publish";
  const language = repo.language || "Software";
  const tag =
    featured.tag ||
    [language, ...(repo.topics || []).slice(0, 2)]
      .map((t) => String(t).toUpperCase())
      .join(" · ");

  return {
    id: String(repo.id),
    name: repo.name,
    title: featured.title || repo.name.replace(/[-_]+/g, " ").trim(),
    tag,
    description:
      featured.description ||
      repo.description ||
      `Public repository built with ${language}.`,
    liveUrl: featured.liveUrl || repo.homepage || "",
    sourceUrl: repo.html_url,
    visual: (featured.visual as ProjectVisual) || "code",
    details: featured.details || [
      repo.description || "Public source available on GitHub.",
      language ? `Primary language: ${language}` : "Polyglot codebase",
      repo.homepage ? `Live deployment: ${repo.homepage}` : "Source-first project",
    ],
    language,
    stars: repo.stargazers_count,
    forks: repo.forks_count,
    topics: repo.topics || [],
    updatedAt: repo.updated_at,
    pushedAt: repo.pushed_at,
    featured: Boolean(featured.featured),
    score,
    evidence: [
      `Public GitHub repository: ${repo.html_url}`,
      repo.homepage ? `Verified homepage: ${repo.homepage}` : null,
      repo.description ? "Owner-provided repository description" : null,
    ].filter(Boolean) as string[],
    sortPriority: featured.sortPriority ?? 1000 - score,
    decision,
  };
}

export const FALLBACK_PROJECTS: PortfolioProject[] = [
  {
    id: "fallback-wreck",
    name: "Wrechship",
    title: FEATURED.Wrechship.title!,
    tag: FEATURED.Wrechship.tag!,
    description: FEATURED.Wrechship.description!,
    liveUrl: FEATURED.Wrechship.liveUrl!,
    sourceUrl: "https://github.com/Eshtiaq-a/Wrechship",
    visual: "wreck",
    details: FEATURED.Wrechship.details!,
    language: "Python",
    stars: 3,
    featured: true,
  },
  {
    id: "fallback-clearcart",
    name: "Clear-Cart",
    title: FEATURED["Clear-Cart"].title!,
    tag: FEATURED["Clear-Cart"].tag!,
    description: FEATURED["Clear-Cart"].description!,
    liveUrl: FEATURED["Clear-Cart"].liveUrl!,
    sourceUrl: "https://github.com/Eshtiaq-a/Clear-Cart",
    visual: "code",
    details: FEATURED["Clear-Cart"].details!,
    language: "TypeScript",
    stars: 3,
    featured: true,
  },
  {
    id: "fallback-grok",
    name: "grok-bot-hackathon",
    title: FEATURED["grok-bot-hackathon"].title!,
    tag: FEATURED["grok-bot-hackathon"].tag!,
    description: FEATURED["grok-bot-hackathon"].description!,
    liveUrl: "",
    sourceUrl: "https://github.com/Eshtiaq-a/grok-bot-hackathon",
    visual: "code",
    details: FEATURED["grok-bot-hackathon"].details!,
    language: "TypeScript",
    stars: 0,
    featured: true,
  },
  {
    id: "fallback-stash",
    name: "stash-money-manager",
    title: FEATURED["stash-money-manager"].title!,
    tag: FEATURED["stash-money-manager"].tag!,
    description: FEATURED["stash-money-manager"].description!,
    liveUrl: FEATURED["stash-money-manager"].liveUrl!,
    sourceUrl: "https://github.com/Eshtiaq-a/stash-money-manager",
    visual: "stash",
    details: FEATURED["stash-money-manager"].details!,
    language: "TypeScript",
    stars: 0,
    featured: true,
  },
];

function readCachedLiveGithub(): CachedProjects | null {
  try {
    const raw = localStorage.getItem(GITHUB_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedProjects;
    if (!Array.isArray(parsed.projects) || typeof parsed.fetchedAt !== "number") return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCachedLiveGithub(projects: PortfolioProject[], allowCache: boolean) {
  if (!allowCache) return;
  try {
    const payload: CachedProjects = { projects, fetchedAt: Date.now() };
    localStorage.setItem(GITHUB_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage errors
  }
}

export function clearCachedPortfolioProjects(): void {
  try {
    localStorage.removeItem(GITHUB_CACHE_KEY);
  } catch {
    // Ignore
  }
}

type UpstreamResult = {
  projects: PortfolioProject[];
  source: "live" | "synced" | "fallback";
};

const githubApiBreaker = new CircuitBreaker({
  name: "github-public-api",
  failureThreshold: 2,
  resetTimeoutMs: 45_000,
  halfOpenMaxAttempts: 1,
});

const syncedJsonBreaker = new CircuitBreaker({
  name: "synced-portfolio-json",
  failureThreshold: 3,
  resetTimeoutMs: 20_000,
  halfOpenMaxAttempts: 1,
});

const portfolioUpstreamPool = new LoadBalancer<UpstreamResult>({
  name: "portfolio-data-pool",
  strategy: "priority-failover",
  nodes: [
    {
      id: "github-live",
      label: "GitHub Public API",
      weight: 3,
      circuitBreaker: githubApiBreaker,
      execute: async ({ signal }) => {
        const res = await fetch(
          `https://api.github.com/users/${GITHUB_USER}/repos?per_page=100&sort=updated&type=owner`,
          {
            signal,
            headers: {
              Accept: "application/vnd.github+json",
            },
          },
        );
        if (!res.ok) {
          throw new Error(`GitHub API HTTP ${res.status}`);
        }
        const repos = (await res.json()) as GhRepo[];
        const projects = repos
          .filter((repo) => !shouldExclude(repo))
          .map(mapRepo)
          .filter((item) => item.decision === "publish")
          .sort((a, b) => a.sortPriority - b.sortPriority || (b.score || 0) - (a.score || 0))
          .map(({ sortPriority: _s, decision: _d, ...project }) => project);
        if (projects.length === 0) {
          throw new Error("GitHub API returned zero publishable repositories");
        }
        return { projects, source: "live" };
      },
    },
    {
      id: "synced-json",
      label: "CI Synced JSON Snapshot",
      weight: 2,
      circuitBreaker: syncedJsonBreaker,
      execute: async ({ signal }) => {
        const res = await fetch(`/portfolio-repos.json?t=${Date.now()}`, {
          cache: "no-store",
          signal,
        });
        if (!res.ok) {
          throw new Error(`Synced JSON HTTP ${res.status}`);
        }
        const data = (await res.json()) as PortfolioPayload;
        if (!Array.isArray(data.projects) || data.projects.length === 0) {
          throw new Error("Synced JSON contained no projects");
        }
        const enriched = data.projects
          .filter((p) => {
            const lower = (p.name || "").toLowerCase();
            if (EXCLUDE_NAMES.has(lower)) return false;
            if (EXCLUDE_PATTERNS.some((re) => re.test(p.name || ""))) return false;
            return true;
          })
          .map((p) => {
          const override = FEATURED[p.name];
          if (!override) return p;
          return {
            ...p,
            title: override.title ?? p.title,
            tag: override.tag ?? p.tag,
            description: override.description ?? p.description,
            liveUrl: override.liveUrl ?? p.liveUrl,
            visual: override.visual ?? p.visual,
            details: override.details ?? p.details,
          };
        });
        return { projects: enriched, source: "synced" };
      },
    },
    {
      id: "verified-fallback",
      label: "Local Verified Snapshot",
      weight: 1,
      execute: async () => ({
        projects: FALLBACK_PROJECTS,
        source: "fallback",
      }),
    },
  ],
});

export function formatRelativeUpdated(iso?: string): string {
  if (!iso) return "";
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return "";
  const mins = Math.floor((Date.now() - ts) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}

export async function loadPortfolioProjects(options?: {
  forceRefresh?: boolean;
  allowCache?: boolean;
  signal?: AbortSignal;
}): Promise<{
  projects: PortfolioProject[];
  source: "synced" | "live" | "fallback";
  traceId: string;
  cached?: boolean;
}> {
  const forceRefresh = Boolean(options?.forceRefresh);
  const allowCache = options?.allowCache ?? true;

  return withSpan(
    "portfolio.load_projects",
    async (span) => {
      span.setAttribute("portfolio.force_refresh", forceRefresh);
      span.setAttribute("portfolio.allow_cache", allowCache);

      if (!forceRefresh && allowCache) {
        const cached = readCachedLiveGithub();
        if (cached && cached.projects.length > 0 && Date.now() - cached.fetchedAt < GITHUB_CACHE_TTL_MS) {
          span.setAttribute("portfolio.cache_hit", true);
          span.setAttribute("portfolio.count", cached.projects.length);
          logger.info("portfolio.cache.hit", {
            traceId: span.traceId,
            spanId: span.spanId,
            context: { count: cached.projects.length },
          });
          return {
            projects: cached.projects,
            source: "live",
            traceId: span.traceId,
            cached: true,
          };
        }
      }

      const execution = await portfolioUpstreamPool.executeWithMeta({
        signal: options?.signal,
        parentContext: { traceId: span.traceId, spanId: span.spanId, traceparent: span.traceparent },
      });

      const { projects, source } = execution.data;
      span.setAttribute("portfolio.source", source);
      span.setAttribute("portfolio.upstream_node", execution.nodeId);
      span.setAttribute("portfolio.count", projects.length);

      if (source === "live") {
        writeCachedLiveGithub(projects, allowCache);
      }

      return {
        projects,
        source,
        traceId: span.traceId,
        cached: false,
      };
    },
    { "portfolio.username": GITHUB_USER },
  );
}
