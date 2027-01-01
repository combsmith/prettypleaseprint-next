# AGENTS.md

This repository follows the organization-wide development standards defined in
[`combsmith/.github/AGENTS.md`](https://github.com/combsmith/.github/blob/main/AGENTS.md).
Read that file before making changes that touch CI, agent configuration, repo
settings or labels. What is specific to this repository is below.

## What this repository is

The CombSmith line of [Pretty Please Print](https://github.com/danileau/prettypleaseprint),
an invite-only 3D print request app for one printer and a handful of people.
`main` here is our product line: upstream's `main` plus our own changes, each
raised as its own pull request and held to the org's gates.

Stack: Next.js 15 (App Router), React 19, TypeScript, Better Auth, Prisma 6 on
PostgreSQL 17, Tailwind 4. Read [`docs/architecture.md`](docs/architecture.md)
before changing structure, [`docs/development.md`](docs/development.md) before
running anything, and [`CONTRIBUTING.md`](CONTRIBUTING.md) for what a good
change looks like here.

## Rules specific to this repository

- **Upstream comes in by pull request.** Merge `danileau/prettypleaseprint` `main`
  into a branch here and raise it like any other change. Changes meant for
  upstream are proposed from a separate fork, never from this repository.
- **Keep upstream's files close to upstream.** Every unrelated edit to one is a
  conflict on the next sync.
- **A merged migration is never edited.** A file under `prisma/migrations/` stays
  byte for byte as merged. A correction is a new migration.
- **Keep the authors of other people's commits.** Do not rewrite an upstream
  contributor's commit under another name.
- **Report a possible vulnerability privately**, as [`SECURITY.md`](SECURITY.md)
  says. Never describe one in an issue, a pull request or a commit message.
- **Upstream's `release-images.yml`, `security-scan.yml` and `traffic.yml` are
  disabled in this repository's Actions settings**, not deleted. Enabling one
  publishes images, scans published images or commits to `main`, so it is a
  maintainer's decision.

## Gates

| Check | Where it comes from |
| --- | --- |
| `guard`, `models`, `verify`, `trivy` | upstream's [`ci.yml`](.github/workflows/ci.yml) |
| `Secret scan (gitleaks)` | org standard, a job in `ci.yml` |
| `CodeQL`, `SonarCloud`, `agent-shield`, `dependency-audit`, `nosonar-marker-gate` | org standard workflows |
| `instruction-hygiene` | org ruleset; there is no file here |

[`.github/required-checks.json`](.github/required-checks.json) declares the first
two rows as required. Org standard workflows are verbatim copies: change the
standard, not the copy. The one exception is `sonarcloud.yml`, which adds a
`coverage` job (its header says so and follows the reference in the standard).
Never skip, weaken or exempt a check to get to green.

More org standard workflows are not checks, but most of them act on their own:

| Workflow | What it does |
| --- | --- |
| `dependabot-automerge.yml` | approves eligible Dependabot pull requests and turns on auto-merge |
| `dependabot-rebase.yml` | updates Dependabot pull requests that are behind and merges the ready ones, with no human review |
| `feature-ideation.yml` | posts feature ideas as Discussions, weekly and for a maintainer's new Idea; only its `project_context` and, optionally, its cron schedule are ours to edit |
| `initiative-driver.yml` | hands the ready sub-issues of an epic labeled `initiative:auto` to `dev-lead`; adding that label is a maintainer's decision |
| `add-to-project.yml` | tracks issues, and pull requests labeled `dev-lead`, on the org's Initiatives board |
| `persona-mention.yml` | starts an org agent when a maintainer names its team handle in a comment, and on pull request events (opened, ready for review, reopened) for the agents that declare that surface |
| `copilot-setup-steps.yml` | prepares the Copilot cloud agent's environment; its install steps are ours and follow `ci.yml` |

## Local Development Commands

- Install: `npm ci && npx prisma generate` (Node 22, as in CI)
- Dev run: `docker compose up -d`, `npm run db:migrate`, `npm run dev`
- Test: `npm run verify:models` needs nothing running; `scripts/full-test.sh`
  raises the real stack and runs every suite
- Lint: `npm run check:secrets -- --all`, `npm run check:links`,
  `npm run check:messages`
- Typecheck: `npm run typecheck`

## Required Environment Variables

[`.env.example`](.env.example) documents every variable. The ones you must have:

- `DATABASE_URL`: PostgreSQL connection string. The example matches the
  development compose file.
- `BETTER_AUTH_SECRET`: 32 or more random bytes, `openssl rand -base64 32`.
- `BETTER_AUTH_URL`: the origin the browser sees, `http://localhost:3000`.
- `ADMIN_EMAIL`, `ADMIN_NAME`: the first admin, used by `npm run db:seed`.
