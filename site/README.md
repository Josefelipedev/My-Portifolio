# Static portfolio page

The public portfolio is a static page built from two inputs:

- **public GitHub data**, read at build time (repositories, commits, pull requests, languages);
- **`content/portfolio.json`**, the approved editorial config (profile, featured projects, experience, skills, links).

It needs no server, API, database or login. GitHub Actions builds it every 6 hours and on every
change to `site/`, and publishes `site/dist` to GitHub Pages (`.github/workflows/pages.yml`).

## Edit the content

1. Change `content/portfolio.json`. The schema (`content/portfolio.schema.json`) is closed:
   unknown fields are rejected, every editorial text needs `en` and `pt-BR`, links must be `https://`.
2. Preview it locally (below), in both languages.
3. Open a pull request. `site-check.yml` validates it with synthetic data only.
4. Merging to `main` publishes it.

Only commit information approved for public release. The editor exports a draft of this JSON. Review the diff before committing it. Check changes to the profile, work history, links and both languages.

Use one entry per position in `experience`. Set `end` to `null` for ongoing roles. Order roles from newest to oldest. The page shows one entry per employer and groups previous roles under a disclosure. The developer journey counts elapsed months from `profile.githubSince`, falling back to `profile.developmentSince`. Only the duration is visible. Professional dates stay on each role.

Featured projects appear once. Other public repositories have a searchable, expandable list. Edit the bilingual names and captions in `src/site/summaries.ts`. New entries use their repository name and a short public description when available. The list and the career timeline work without JavaScript.

The local SVG illustrations use finite CSS animations. Project previews play once when they enter the viewport. The system’s reduced motion setting turns off the animations and smooth scrolling.

The collector reads public metadata only. A successful inventory removes any featured repository that is no longer public. Changes to `src/config.ts` require `npm run schema` and an equivalent update to the private editor validator.
The email address only appears on the page if `links.email` is set.

## Commands

```bash
cd site
npm ci
npm test                 # unit and build tests (synthetic data)
npm run typecheck
GITHUB_TOKEN=$(gh auth token) npm run build   # live public data into dist/
npm run check:dist       # what CI runs before publishing
npm run preview          # http://localhost:4321/
npm run schema           # regenerate content/portfolio.schema.json after changing src/config.ts
```

`SITE_FIXTURE=tests/fixtures/github.json SITE_NOW=2026-12-18T12:00:00Z npm run build` builds from
synthetic data without calling GitHub.

## How the numbers are calculated

See `src/github/metrics.ts` for the definitions. The overview covers the recent window and the calendar covers the longer history.
Commits are counted per repository on the default branch, filtered by author, deduplicated by SHA,
over the last complete days in UTC. If any repository cannot be read, totals are hidden rather than
under-counted. If the repository inventory fails, the build fails and the last good page stays online.

## Roll back

- Content: revert the commit that changed `content/portfolio.json` and merge; the page rebuilds.
- Domain: `portfolio.josefelipedev.com` is a DNS-only CNAME to `josefelipedev.github.io` in Cloudflare,
  set as the custom domain in Settings → Pages (HTTPS enforced). `siteUrl` in `content/portfolio.json`
  must match it. The legacy Worker route for this name was removed; the Worker itself was kept.
- Emergency removal: run the **Pages** workflow manually after reverting, or unpublish the site in
  Settings → Pages. A static copy may stay in caches for a while.

## Files

| Path | Purpose |
|---|---|
| `src/config.ts` | Closed schema of the public config |
| `src/github/` | GitHub client, catalog rules and metrics |
| `src/site/` | HTML rendering, EN/PT-BR texts (`i18n/`), CSS and the small progressive-enhancement script |
| `scripts/check-dist.ts` | Blocks publishing if `dist/` holds credentials, internal addresses, unapproved emails or unexpected files |
| `tests/` | Tests and synthetic GitHub fixtures |
