# Portfolio GitHub curator

This portfolio no longer depends on an external `CURATION_ENDPOINT`.

## What runs

`automation/sync-github.mjs` fetches public repositories for `Eshtiaq-a`, filters out
forks / assignments / practice / test repos, scores the rest, and writes
`public/portfolio-repos.json`.

The Vite site:

1. Prefers a **live GitHub API** read on page load (so new repos appear immediately).
2. Falls back to `public/portfolio-repos.json` from the Action.
3. Falls back to a small local featured list if both fail.

## Workflow

`.github/workflows/curate-github.yml` runs:

- daily (`cron`)
- on manual `workflow_dispatch`
- when curation files change on `main`
- on `repository_dispatch` type `portfolio-sync`

It commits updates to `public/portfolio-repos.json` as **Eshtiaq Ahmad**.

## Optional admin endpoint

`VITE_CURATION_ENDPOINT` is only needed for `/admin/submit` (LinkedIn / credentials /
achievements). Public GitHub project sync works without it.

## Publish policy (heuristic)

- Exclude forks, archived repos, profile/readme repo, this portfolio repo, and
  names matching assignment / practice / homework / test patterns.
- Score from homepage, description quality, stars, forks, topics, language.
- Featured enrichments (Stash, WrechShip, Clear Cut) always publish.
- Score ≥ 70 publishes; 55–69 is review-only; below 55 is rejected in the JSON audit list.
