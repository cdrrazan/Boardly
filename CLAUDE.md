# CLAUDE.md

Project instructions for Claude Code. Follow everything here unless Rajan says otherwise in the session. Keep this file short and current: when a command or convention changes, update it in the same commit. Personal, uncommitted overrides go in `CLAUDE.local.md` (gitignored).

*Standard sections from `~/.claude/templates/CLAUDE.md`; its rules mirror `~/.claude/rules/dev.md`.*

## Project

- **Name:** Boardly
- **What it is:** a config-driven GitHub Action that puts a GitHub Projects (v2) board on autopilot, for teams and solo devs who plan in Projects
- **Repo:** `cdrrazan/Boardly` · **Visibility:** public · **License:** MIT
- **Stack:** TypeScript 5 (strict, ESM) · Node 24 (`node24` action runtime) · Octokit GraphQL · Zod 4 · `@vercel/ncc` · `node:test` + `tsx`
- **Live / demo:** https://boardly-gh.pages.dev (marketing site in `web/`) · Ruby edition: `cdrrazan/Boardly-ruby`
- **Author:** Rajan Bhattarai (@cdrrazan) · github@rajan.dev
- **Tickets:** GitHub issues

## What this is

Boardly is a config-driven **GitHub Action** that automates GitHub Projects (v2): sprint rollover, stale-card nudges, sub-issue Done-gating with parent roll-up, sprint digests, daily standups, and priority auto-sort. It runs inside the adopter's own GitHub — no hosted infrastructure. A static marketing site lives in `web/`.

## Commands

```bash
npm run typecheck        # tsc --noEmit (strict, ES modules)
npm test                 # node:test via tsx, all test/*.test.ts
npm run build            # ncc bundle src/ -> dist/index.js (committed)
npm run all              # typecheck + test + build (run before committing)
npm run lint             # ESLint (12 known offenses; not in CI yet)
npm run lint:fix         # safe autofixes only

# Single test file
node --import tsx --test test/features.test.ts
# Single test by name
node --import tsx --test --test-name-pattern="rollover" test/features.test.ts
```

**CI requires `dist/` to be in sync with `src/`.** After any change under `src/`, run `npm run build` and commit the regenerated `dist/`. CI fails if `git status --porcelain dist` is non-empty. `dist/` is a committed artifact, not gitignored — this is required for JS-based GitHub Actions.

## Architecture

Full detail in `docs/ARCHITECTURE.md` and `TECH_STACK.md`. The essentials:

- **Fetch once, act many.** `index.ts` reads Action inputs, loads/validates config, fetches the project a single time into an in-memory `ProjectGraph` (`types.ts`), then dispatches features over that snapshot. Keeps API usage low and makes features unit-testable without network.
- **Feature dispatch.** `index.ts` holds a `RUNNERS` map (feature key → `run<Feature>(ctx: RunContext)`) and `isEnabled`. The `only` input runs one feature; otherwise every enabled feature runs. **A failing feature is logged + marked failed but does not abort the others**; the audit trail is always flushed.
- **Config is a Zod schema.** `config.ts` is the single source of truth for config shape (with defaults); `loadConfig()` turns `.github/project-automation.yml` into a validated `Config` or a friendly error.
- **Fields referenced by name.** Users name their own Status/Priority/Iteration fields; config maps names, and `util/project.ts` resolves them to ids at runtime (`statusOf`, `iterationOf`, `isDone`, `optionId`, …). Missing fields produce an error listing what *is* available.
- **`dry-run` is centralized.** Features call `ctx.audit.record(...)` first, then check `ctx.dryRun` before mutating — so the audit trail is identical whether or not changes apply.
- **De-dup via hidden markers.** Nudges/gate comments embed an HTML comment marker; before commenting a feature scans existing comments and skips if it already acted during the current status "stint" (comment newer than the status's `updatedAt`).
- **"Time in status"** ≈ each field value's `updatedAt` from the Projects v2 API, not a timeline walk.

Data flows through the normalized `ProjectGraph`/`ProjectItem`/`ProjectField` model — downstream code never touches raw GraphQL JSON.

### Module map

| Module | Responsibility |
|--------|----------------|
| `src/index.ts` | Entry point: inputs → config → fetch → dispatch → flush audit. |
| `src/config.ts` | Zod schema + `loadConfig()` YAML loader. |
| `src/types.ts` | Normalized `ProjectGraph` model. |
| `src/github/` | `queries.ts` (GraphQL docs), `client.ts` (`ProjectClient`: pages project, normalizes, typed mutation/comment helpers, sends `sub_issues` header), `normalize.ts`. |
| `src/features/` | One file per feature. `context.ts` defines `RunContext`. Pure logic; side effects via `ctx.client`. |
| `src/notify/` | Slack (native `fetch`) + email (`nodemailer`) channels + `Notifier`. |
| `src/util/` | `audit.ts` (action accumulator + job-summary table, dry-run seam), `dates.ts`, `project.ts` (field accessors). |
| `test/helpers.ts` | Hand-built `ProjectGraph`s + `FakeClient` that records mutations. Feature tests run real `run*` against fabricated boards, assert on recorded calls. |

## Adding a feature

`features/<name>.ts` exporting `run<Feature>(ctx)` → extend the Zod schema in `config.ts` → register in `index.ts` `RUNNERS` + `isEnabled` → record every action through `ctx.audit`, honor `ctx.dryRun` → add tests + a `docs/use-cases/` page. Steps in `CONTRIBUTING.md#adding-a-new-feature`.

## The website (`web/`)

Plain HTML + CSS + vanilla JS, **no build step**, dark-only. Deployed to Cloudflare Pages via Git integration. Security headers in `web/_headers`.

## How to work in this repo

1. **Tests first.** Write the failing `node:test` case in `test/` (using the `FakeClient` + fabricated boards from `test/helpers.ts`), then the implementation, then refactor. No feature or bug fix lands without a test, including its dry-run path.
2. **Before finishing any task:** `npm run all` passes, `dist/` is rebuilt and committed, and docs are updated if behaviour, config or inputs changed: README, `docs/CONFIGURATION.md`, the matching `docs/use-cases/` recipe, `project-automation.example.yml`, `action.yml`, CHANGELOG `Unreleased`.
3. **Commit only when Rajan asks**, then in small atomic Conventional Commits (`feat:` `fix:` `refactor:` `test:` `docs:` `style:` `chore:` `build:` `ci:` `perf:`). If Rajan says "don't commit", "I'll commit" or "review only", leave changes unstaged and hand back suggested messages.
4. **Branches:** base is `develop` if it exists on origin, else `main` (today: `main`). Never commit directly to `develop`/`main` unless Rajan explicitly says "commit to main". Branch as `type/TICKET-desc` or `type/desc`. Push and PRs need Rajan's OK; never force-push, never merge a PR.
5. **Ask before:** adding a dependency, changing an action input or output, renaming a config key or `only:` value, or any architectural change. These are public API for every adopter's workflow.
6. **Releases:** adopters pin `cdrrazan/Boardly@v1`; the `major-tag` workflow moves `v1`. Breaking config or input changes need a new major.
7. **Don't guess.** Never invent URLs, version history or features in docs.

## Code standards

- **Naming:** `camelCase` functions/variables · `PascalCase` types, interfaces and classes · `UPPER_SNAKE_CASE` constants · feature files `camelCase.ts` exporting `run<Feature>` · config keys `camelCase`, `only:` values `kebab-case`.
- **TSDoc** on every exported function, type and class: a summary line, plus `@param` / `@returns` / `@throws` where they add something.
- **Comments explain *why*:** API quirks, workarounds, edge cases. No noise comments, no commented-out code.
- Raw GraphQL JSON stays inside `src/github/`; everything else works on the normalized `ProjectGraph` model.
- Secrets are referenced by env-var **name** in config, never inlined.

## Definition of done

- [ ] Tests written first and passing (`npm test`)
- [ ] `npm run typecheck` clean, no new ESLint offenses
- [ ] `dist/` rebuilt and committed
- [ ] Exported code documented (TSDoc)
- [ ] Docs + CHANGELOG `Unreleased` updated for user-facing changes
- [ ] Atomic Conventional Commits, no secrets, CI green

## Never

- Commit secrets, `.env` files, tokens or webhook URLs
- Force-push, or commit directly to `develop` / `main` (unless Rajan explicitly says "commit to main")
- Hand-edit `dist/`
- Mix unrelated changes in one commit
- Add dependencies, or rename inputs, outputs, config keys or `only:` values, without asking
- Start, stop or restart apps, servers or background processes unless asked
