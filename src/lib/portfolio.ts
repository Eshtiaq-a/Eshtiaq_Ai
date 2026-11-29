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

const FEATURED: Record<string, Partial<PortfolioProject> & { sortPriority?: number }> = {
  "stash-money-manager": {
    title: "Stash — Student Money Manager",
    tag: "NEXT.JS · TYPESCRIPT · SUPABASE",
    description:
      "A student-focused money-management application for tracking daily expenses, setting monthly budgets, and making saving more engaging through a points system.",
    visual: "stash",
    details: [
      "One-tap expense logging for food, transport, shopping, and other categories",
      "Personal daily limits, monthly budgets, and gamified Stash Points",
      "Multi-currency support for BDT, USD, INR, and SAR",
      "Google and GitHub authentication through Supabase",
      "Built with Next.js, React, TypeScript, Tailwind CSS, Framer Motion, Supabase, and PostgreSQL",
    ],
    featured: true,
    sortPriority: 10,
  },
  Wrechship: {
    title: "WrechShip — Maritime Disaster Dataset & Explorer",
    tag: "PYTHON · GEOSPATIAL DATA · WEB",
    description:
      "An open-source historical dataset and exploration tool for documented maritime disasters, designed for researchers, developers, and data visualisation work.",
    visual: "wreck",
    details: [
      "5,649 documented shipwreck records with vessel, loss, casualty, and coordinate data",
      "Structured CSV, JSON, Python, Pandas, mapping, and geospatial analysis workflows",
      "Supporting scripts for importing, cleaning, validating, and updating data",
      "A public data-explorer website for browsing the collection",
    ],
    featured: true,
    sortPriority: 20,
  },
  "Clear-Cut-": {
    title: "Clear Cut — Global Discount Finder",
    tag: "TYPESCRIPT · WEB · PRODUCT",
    description:
      "A platform for discovering discounted products from companies around the globe — built to make deals easier to find and compare.",
    liveUrl: "https://clear-cut-seven.vercel.app",
    visual: "code",
    details: [
      "Aggregates discounted products across multiple brands and regions",
      "Live product experience deployed on Vercel",
      "Typed TypeScript frontend focused on clarity and speed",
    ],
    featured: true,
    sortPriority: 30,
  },
};

const EXCLUDE_NAMES = new Set([GITHUB_USER.toLowerCase(), "portfolio-main", "test"]);
const EXCLUDE_PATTERNS = [
  /^assignment[_-]?\d*$/i,
  /practice/i,
  /homework/i,
  /tutorial[-_]?clone/i,
  /^test[-_]/i,
  /[-_]test$/i,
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
  let score = 40;
  if (repo.homepage) score += 25;
  if (repo.description && repo.description.trim().length > 20) score += 20;
  if (repo.stargazers_count > 0) score += Math.min(repo.stargazers_count * 3, 15);
  if (repo.forks_count > 0) score += 5;
  if (repo.topics?.length) score += Math.min(repo.topics.length * 2, 8);
  if (repo.language) score += 5;
  if (FEATURED[repo.name]) score = Math.max(score, 90);
  return Math.min(score, 100);
}

function mapRepo(repo: GhRepo): PortfolioProject & { sortPriority: number; decision: string } {
  const featured = FEATURED[repo.name] || {};
  const score = scoreRepo(repo);
  const decision = featured.featured || score >= 70 ? "publish" : score >= 55 ? "review" : "reject";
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

/** Fallback featured projects if both JSON and live GitHub are unavailable. */
export const FALLBACK_PROJECTS: PortfolioProject[] = [
  {
    id: "fallback-wreck",
    name: "Wrechship",
    title: "WrechShip — Maritime Disaster Dataset & Explorer",
    tag: "PYTHON · GEOSPATIAL DATA · WEB",
    description:
      "An open-source historical dataset and exploration tool for documented maritime disasters, designed for researchers, developers, and data visualisation work.",
    liveUrl: "https://www.wreckship.me/",
    sourceUrl: "https://github.com/Eshtiaq-a/Wrechship",
    visual: "wreck",
    details: FEATURED.Wrechship.details!,
    featured: true,
  },
  {
    id: "fallback-stash",
    name: "stash-money-manager",
    title: "Stash — Student Money Manager",
    tag: "NEXT.JS · TYPESCRIPT · SUPABASE",
    description:
      "A student-focused money-management application for tracking daily expenses, setting monthly budgets, and making saving more engaging through a points system.",
    liveUrl: "https://stash-saver.vercel.app/",
    sourceUrl: "https://github.com/Eshtiaq-a/stash-money-manager",
    visual: "stash",
    details: FEATURED["stash-money-manager"].details!,
    featured: true,
  },
  {
    id: "fallback-clearcut",
    name: "Clear-Cut-",
    title: "Clear Cut — Global Discount Finder",
    tag: "TYPESCRIPT · WEB · PRODUCT",
    description:
      "A platform for discovering discounted products from companies around the globe — built to make deals easier to find and compare.",
    liveUrl: "https://clear-cut-seven.vercel.app",
    sourceUrl: "https://github.com/Eshtiaq-a/Clear-Cut-",
    visual: "code",
    details: FEATURED["Clear-Cut-"].details!,
    featured: true,
  },
];

async function loadSyncedJson(): Promise<PortfolioProject[] | null> {
  try {
    const res = await fetch(`/portfolio-repos.json?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as PortfolioPayload;
    if (!Array.isArray(data.projects) || data.projects.length === 0) return null;
    return data.projects;
  } catch {
    return null;
  }
}

async function loadLiveGithub(): Promise<PortfolioProject[] | null> {
  try {
    const res = await fetch(
      `https://api.github.com/users/${GITHUB_USER}/repos?per_page=100&sort=updated&type=owner`,
      {
        headers: {
          Accept: "application/vnd.github+json",
        },
      },
    );
    if (!res.ok) return null;
    const repos = (await res.json()) as GhRepo[];
    return repos
      .filter((repo) => !shouldExclude(repo))
      .map(mapRepo)
      .filter((item) => item.decision === "publish")
      .sort((a, b) => a.sortPriority - b.sortPriority || (b.score || 0) - (a.score || 0))
      .map(({ sortPriority: _s, decision: _d, ...project }) => project);
  } catch {
    return null;
  }
}

export async function loadPortfolioProjects(): Promise<{
  projects: PortfolioProject[];
  source: "synced" | "live" | "fallback";
}> {
  const live = await loadLiveGithub();
  if (live && live.length > 0) return { projects: live, source: "live" };

  const synced = await loadSyncedJson();
  if (synced && synced.length > 0) return { projects: synced, source: "synced" };

  return { projects: FALLBACK_PROJECTS, source: "fallback" };
}
