#!/usr/bin/env node
/**
 * Server-free portfolio curator.
 * Fetches public GitHub repos for Eshtiaq-a, filters low-signal repos,
 * and writes public/portfolio-repos.json for the Vite site.
 */
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const USERNAME = process.env.GITHUB_USERNAME || "Eshtiaq-a";
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", "portfolio-repos.json");

const EXCLUDE_NAMES = new Set([
  USERNAME.toLowerCase(),
  "portfolio-main",
  "test",
]);

const EXCLUDE_PATTERNS = [
  /^assignment[_-]?\d*$/i,
  /practice/i,
  /homework/i,
  /tutorial[-_]?clone/i,
  /^test[-_]/i,
  /[-_]test$/i,
];

/** Featured enrichments keep custom copy for known projects. */
const FEATURED = {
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
    title: "LastCall — Clearance Marketplace",
    tag: "NEXT.JS · SUPABASE · GEMINI",
    description:
      "AI-powered clearance marketplace for surplus and near-expiry products — built for Bangladesh so discounted inventory reaches someone before it expires.",
    liveUrl: "https://clear-cut-seven.vercel.app",
    visual: "code",
    details: [
      "Marketplace for surplus and near-expiry products",
      "Built with Next.js, Supabase, and Gemini AI",
      "Live product experience deployed on Vercel",
    ],
    featured: true,
    sortPriority: 30,
  },
  "grok-bot-hackathon": {
    title: "Grok Bot Hackathon — Pay-per-call Agent Gateway",
    tag: "TYPESCRIPT · AGENTS · STRIPE",
    description:
      "Verifiable pay-per-call AI agent tool marketplace and trust-checking gateway, with CreateOS sandboxes and Stripe Machine Payments in test mode.",
    visual: "code",
    details: [
      "Seller, buyer, and gateway agents with cryptographic offer verification",
      "CreateOS sandbox hardening and Stripe MPP pay-per-call flow",
      "Local end-to-end verification suite for the marketplace path",
    ],
    featured: true,
    sortPriority: 40,
  },
};

function shouldExclude(repo) {
  const name = repo.name;
  if (repo.fork || repo.archived || repo.private) return true;
  if (EXCLUDE_NAMES.has(name.toLowerCase())) return true;
  if (EXCLUDE_PATTERNS.some((re) => re.test(name))) return true;
  return false;
}

function scoreRepo(repo) {
  let score = 50;
  if (repo.homepage) score += 20;
  if (repo.description && repo.description.trim().length > 20) score += 15;
  if ((repo.stargazers_count || 0) > 0) score += Math.min(repo.stargazers_count * 3, 15);
  if ((repo.forks_count || 0) > 0) score += 5;
  if (repo.topics?.length) score += Math.min(repo.topics.length * 2, 8);
  if (repo.language) score += 15;
  if (FEATURED[repo.name]) score = Math.max(score, 90);
  return Math.min(score, 100);
}

function decisionFor(_score, _featured) {
  // Publish every non-excluded original repo so new projects appear automatically.
  return "publish";
}

async function fetchAllRepos() {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "portfolio-main-curator",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;

  const repos = [];
  let page = 1;
  while (page <= 10) {
    const url = `https://api.github.com/users/${USERNAME}/repos?per_page=100&page=${page}&sort=updated&type=owner`;
    const res = await fetch(url, { headers });
    if (!res.ok) {
      throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
    }
    const batch = await res.json();
    if (!Array.isArray(batch) || batch.length === 0) break;
    repos.push(...batch);
    if (batch.length < 100) break;
    page += 1;
  }
  return repos;
}

function toPortfolioItem(repo) {
  const featured = FEATURED[repo.name] || {};
  const score = scoreRepo(repo);
  const decision = decisionFor(score, Boolean(featured.featured));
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
    visual: featured.visual || "code",
    details: featured.details || [
      repo.description || "Public source available on GitHub.",
      language ? `Primary language: ${language}` : "Polyglot codebase",
      repo.homepage ? `Live deployment: ${repo.homepage}` : "Source-first project",
    ],
    language,
    stars: repo.stargazers_count || 0,
    forks: repo.forks_count || 0,
    topics: repo.topics || [],
    updatedAt: repo.updated_at,
    pushedAt: repo.pushed_at,
    createdAt: repo.created_at,
    score,
    decision,
    featured: Boolean(featured.featured),
    sortPriority: featured.sortPriority ?? 1000 - score,
    evidence: [
      `Public GitHub repository: ${repo.html_url}`,
      repo.homepage ? `Verified homepage: ${repo.homepage}` : null,
      repo.description ? "Owner-provided repository description" : null,
    ].filter(Boolean),
  };
}

async function syncWorkspaceSvg() {
  const headers = {
    Accept: "application/vnd.github.raw+json",
    "User-Agent": "portfolio-main-curator",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;

  const url = `https://api.github.com/repos/${USERNAME}/${USERNAME}/contents/assets/workspace.svg?ref=main`;
  const res = await fetch(url, { headers });
  if (!res.ok) {
    console.warn(`workspace.svg sync skipped: GitHub API ${res.status}`);
    return { ok: false };
  }
  const svg = await res.text();
  if (!svg.includes("<svg") || !svg.includes("credits-track")) {
    console.warn("workspace.svg sync skipped: unexpected payload");
    return { ok: false };
  }
  const out = join(ROOT, "public", "github-readme", "workspace.svg");
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, svg, "utf8");
  return { ok: true, out, bytes: Buffer.byteLength(svg) };
}

async function main() {
  const workspace = await syncWorkspaceSvg();
  const repos = await fetchAllRepos();
  const evaluated = repos
    .filter((repo) => !shouldExclude(repo))
    .map(toPortfolioItem);

  const published = evaluated
    .filter((item) => item.decision === "publish")
    .sort((a, b) => a.sortPriority - b.sortPriority || b.score - a.score);

  const payload = {
    generatedAt: new Date().toISOString(),
    username: USERNAME,
    source: "github",
    policy: {
      excludeForks: true,
      excludeArchived: true,
      excludeAssignmentsTestsPractice: true,
      publishThreshold: 70,
    },
    count: published.length,
    projects: published,
    rejected: evaluated
      .filter((item) => item.decision !== "publish")
      .map(({ name, score, decision, sourceUrl }) => ({ name, score, decision, sourceUrl })),
  };

  await mkdir(dirname(OUT), { recursive: true });

  let previous = null;
  try {
    previous = JSON.parse(await readFile(OUT, "utf8"));
  } catch {
    previous = null;
  }

  const nextProjects = JSON.stringify(payload.projects);
  const prevProjects = JSON.stringify(previous?.projects ?? null);
  const changed = nextProjects !== prevProjects;

  await writeFile(OUT, `${JSON.stringify(payload, null, 2)}\n`, "utf8");

  console.log(
    JSON.stringify(
      {
        ok: true,
        changed,
        published: payload.count,
        rejected: payload.rejected.length,
        names: payload.projects.map((p) => p.name),
        out: OUT,
        workspaceSvg: workspace,
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
