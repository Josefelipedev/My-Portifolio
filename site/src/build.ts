import { copyFile, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANGUAGES, loadConfig, type PortfolioConfig } from './config.js';
import { buildCatalog, type Catalog } from './github/catalog.js';
import { FixtureGitHubSource } from './github/fixture-source.js';
import { HttpGitHubSource } from './github/http-source.js';
import { collectActivity, type ActivityModel } from './github/metrics.js';
import type { GitHubSource } from './github/types.js';
import { LANGUAGE_PATHS, renderPage } from './site/render.js';

const siteDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export interface BuildOptions {
  configPath: string;
  outDir: string;
  source: GitHubSource;
  now: Date;
  log?: (message: string) => void;
}

export interface BuildResult {
  config: PortfolioConfig;
  catalog: Catalog;
  activity: ActivityModel;
  files: string[];
}

export async function build(options: BuildOptions): Promise<BuildResult> {
  const log = options.log ?? (() => {});
  const config = await loadConfig(options.configPath);

  // A failed inventory throws here, so the last good deployment stays online.
  const repos = await options.source.listOwnedRepos(config.username);
  if (repos.length === 0) throw new Error('GitHub returned no repositories; refusing to publish an empty catalog');
  const catalog = buildCatalog(repos, config);
  log(`catalog: ${catalog.entries.length} shown, excluded ${JSON.stringify(catalog.excluded)}`);

  const missingFeatured = config.featured.filter(
    (f) => !catalog.entries.some((e) => e.repo.fullName.toLowerCase() === f.repository.toLowerCase()),
  );
  if (missingFeatured.length > 0) {
    throw new Error(
      `Featured repositories are not public catalog entries: ${missingFeatured.map((f) => f.repository).join(', ')}`,
    );
  }

  const activity = await collectActivity(options.source, catalog, config, options.now, log);
  log(`commits: ${activity.commits.status}, pull requests: ${activity.pullRequests.status}, languages: ${activity.languages.status}`);

  await rm(options.outDir, { recursive: true, force: true });
  const files: string[] = [];
  const write = async (relative: string, content: string) => {
    const target = join(options.outDir, relative);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, content);
    files.push(relative);
  };

  for (const lang of LANGUAGES) {
    await write(`${LANGUAGE_PATHS[lang]}index.html`, renderPage({ config, catalog, activity, lang }));
  }

  const assetsDir = join(siteDir, 'src/site/assets');
  await mkdir(join(options.outDir, 'assets'), { recursive: true });
  for (const asset of await readdir(assetsDir)) {
    await copyFile(join(assetsDir, asset), join(options.outDir, 'assets', asset));
    files.push(`assets/${asset}`);
  }

  const base = config.siteUrl.endsWith('/') ? config.siteUrl : `${config.siteUrl}/`;
  await write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${base}sitemap.xml\n`);
  await write(
    'sitemap.xml',
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${LANGUAGES.map(
      (lang) => `  <url><loc>${new URL(LANGUAGE_PATHS[lang], base).toString()}</loc><lastmod>${activity.collectedAt.slice(0, 10)}</lastmod></url>`,
    ).join('\n')}\n</urlset>\n`,
  );
  await write(
    '404.html',
    `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Not found</title><link rel="stylesheet" href="${base}assets/site.css"></head><body><main class="wrap hero"><h1>404</h1><p><a href="${base}">${config.profile.name}</a></p></main></body></html>\n`,
  );
  await write('.nojekyll', '');
  return { config, catalog, activity, files };
}

async function main() {
  const fixture = process.env.SITE_FIXTURE;
  const source: GitHubSource = fixture
    ? await FixtureGitHubSource.fromFile(resolve(fixture))
    : new HttpGitHubSource({ token: process.env.GITHUB_TOKEN });
  const now = process.env.SITE_NOW ? new Date(process.env.SITE_NOW) : new Date();
  const result = await build({
    configPath: resolve(process.env.SITE_CONFIG ?? join(siteDir, 'content/portfolio.json')),
    outDir: resolve(process.env.SITE_OUT ?? join(siteDir, 'dist')),
    source,
    now,
    log: (message) => console.log(message),
  });
  console.log(`built ${result.files.length} files (${fixture ? 'fixture data' : 'live GitHub data'})`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
