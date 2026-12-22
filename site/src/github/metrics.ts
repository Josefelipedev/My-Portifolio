import type { PortfolioConfig } from '../config.js';
import type { Catalog, CatalogEntry } from './catalog.js';
import { EmptyRepositoryError, type GitHubSource, type SearchResult, type PullRequestSummary } from './types.js';

/** Bump when a definition below changes, so the page can say the method changed. */
export const METRICS_VERSION = 1;

export type Coverage = 'complete' | 'partial' | 'unavailable';

/** An inclusive range of whole UTC days, as YYYY-MM-DD. */
export interface DayRange {
  start: string;
  end: string;
  days: number;
}

export interface CommitMetrics {
  status: Coverage;
  failedRepos: string[];
  /** Null when coverage is not complete: a partial total would understate the work. */
  current: number | null;
  previous: number | null;
  activeDays: number | null;
  activeProjects: number | null;
  /** Commits per UTC day over the history range; only set when complete. */
  daily: Record<string, number> | null;
}

export interface RecentProject {
  name: string;
  url: string;
  lastCommitDate: string;
  commitsInWindow: number;
}

export interface PullRequestMetrics {
  status: Coverage;
  opened: number | null;
  merged: number | null;
  openedExternal: number | null;
}

export interface LanguageShare {
  name: string;
  bytes: number;
  share: number;
}

export interface ActivityModel {
  metricsVersion: number;
  collectedAt: string;
  window: DayRange;
  previousWindow: DayRange;
  history: DayRange | null;
  catalogCount: number;
  eligibleCount: number;
  stars: number;
  forks: number;
  commits: CommitMetrics;
  recent: RecentProject[];
  projectDays: Record<string, number>;
  pullRequests: PullRequestMetrics;
  languages: { status: Coverage; shares: LanguageShare[] };
}

const DAY_MS = 86_400_000;

function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function addDays(day: string, delta: number): string {
  return isoDay(new Date(Date.parse(`${day}T00:00:00Z`) + delta * DAY_MS));
}

/** The current window ends yesterday (UTC): the day in progress never mixes with complete days. */
export function computeRanges(now: Date, windowDays: number, historyDays: number) {
  const end = addDays(isoDay(now), -1);
  const window: DayRange = { start: addDays(end, -(windowDays - 1)), end, days: windowDays };
  const previousEnd = addDays(window.start, -1);
  const previousWindow: DayRange = {
    start: addDays(previousEnd, -(windowDays - 1)),
    end: previousEnd,
    days: windowDays,
  };
  const history: DayRange | null =
    historyDays > 0 ? { start: addDays(end, -(historyDays - 1)), end, days: historyDays } : null;
  return { window, previousWindow, history };
}

function inRange(day: string, range: DayRange): boolean {
  return day >= range.start && day <= range.end;
}

async function mapLimited<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let index = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (index < items.length) {
      const current = index++;
      results[current] = await fn(items[current]!);
    }
  });
  await Promise.all(workers);
  return results;
}

/** Forks never count towards the main indicators, even when the catalog shows them. */
function eligibleEntries(catalog: Catalog): CatalogEntry[] {
  return catalog.entries.filter((entry) => !entry.repo.fork);
}

export async function collectActivity(
  source: GitHubSource,
  catalog: Catalog,
  config: PortfolioConfig,
  now: Date,
  log: (message: string) => void = () => {},
): Promise<ActivityModel> {
  const { window, previousWindow, history } = computeRanges(now, config.activity.windowDays, config.activity.historyDays);
  const eligible = eligibleEntries(catalog);
  const fetchStart = history && history.start < previousWindow.start ? history.start : previousWindow.start;

  // Commits by the user on each repository's default branch.
  const failedRepos: string[] = [];
  const perRepo = await mapLimited(eligible, 4, async (entry) => {
    try {
      const commits = await source.listCommits(entry.repo, config.username, `${fetchStart}T00:00:00Z`, `${window.end}T23:59:59Z`);
      return { entry, commits };
    } catch (error) {
      if (error instanceof EmptyRepositoryError) return { entry, commits: [] };
      log(`commits unavailable for ${entry.repo.fullName}: ${(error as Error).message}`);
      failedRepos.push(entry.repo.fullName);
      return { entry, commits: null };
    }
  });

  const currentShas = new Set<string>();
  const previousShas = new Set<string>();
  const activeDays = new Set<string>();
  const daily: Record<string, number> = {};
  const dailyShas = new Set<string>();
  const activeRepoIds = new Set<number>();
  const recent: RecentProject[] = [];
  const projectDays: Record<string, number> = Object.create(null);

  for (const { entry, commits } of perRepo) {
    if (!commits) continue;
    let last = '';
    let inWindow = 0;
    const days = new Set<string>();
    for (const commit of commits) {
      const day = commit.date.slice(0, 10);
      if (inRange(day, window)) {
        if (!currentShas.has(commit.sha)) {
          currentShas.add(commit.sha);
          activeDays.add(day);
        }
        activeRepoIds.add(entry.repo.id);
        inWindow++;
        days.add(day);
      } else if (inRange(day, previousWindow)) {
        previousShas.add(commit.sha);
      }
      if (history && inRange(day, history) && !dailyShas.has(commit.sha)) {
        dailyShas.add(commit.sha);
        daily[day] = (daily[day] ?? 0) + 1;
      }
      if (day <= window.end && day > last) last = day;
    }
    projectDays[entry.repo.fullName.toLowerCase()] = days.size;
    if (last) {
      recent.push({ name: entry.repo.name, url: entry.repo.htmlUrl, lastCommitDate: last, commitsInWindow: inWindow });
    }
  }

  const commitStatus: Coverage =
    failedRepos.length === 0 ? 'complete' : failedRepos.length === eligible.length ? 'unavailable' : 'partial';
  const complete = commitStatus === 'complete';
  const commits: CommitMetrics = {
    status: commitStatus,
    failedRepos: failedRepos.sort(),
    current: complete ? currentShas.size : null,
    previous: complete ? previousShas.size : null,
    activeDays: complete ? activeDays.size : null,
    activeProjects: complete ? activeRepoIds.size : null,
    daily: complete && history ? daily : null,
  };
  recent.sort((a, b) => b.lastCommitDate.localeCompare(a.lastCommitDate) || a.name.localeCompare(b.name));

  // Public pull requests authored by the user in the current window.
  const pullRequests = await collectPullRequests(source, config.username, window, log);

  // Language bytes across eligible repositories.
  const totals: Record<string, number> = {};
  let languageFailures = 0;
  if (config.activity.showLanguages) {
    await mapLimited(eligible, 4, async (entry) => {
      try {
        for (const [name, bytes] of Object.entries(await source.languages(entry.repo))) {
          totals[name] = (totals[name] ?? 0) + bytes;
        }
      } catch (error) {
        languageFailures++;
        log(`languages unavailable for ${entry.repo.fullName}: ${(error as Error).message}`);
      }
    });
  }

  return {
    metricsVersion: METRICS_VERSION,
    collectedAt: now.toISOString(),
    window,
    previousWindow,
    history: commits.daily ? history : null,
    catalogCount: catalog.entries.length,
    eligibleCount: eligible.length,
    stars: eligible.reduce((sum, entry) => sum + entry.repo.stars, 0),
    forks: eligible.reduce((sum, entry) => sum + entry.repo.forks, 0),
    commits,
    recent: recent.slice(0, 5),
    projectDays,
    pullRequests,
    languages: {
      status: !config.activity.showLanguages
        ? 'unavailable'
        : languageFailures === 0
          ? 'complete'
          : languageFailures === eligible.length
            ? 'unavailable'
            : 'partial',
      shares: topLanguages(totals, 6),
    },
  };
}

export function topLanguages(totals: Record<string, number>, keep: number): LanguageShare[] {
  const sum = Object.values(totals).reduce((a, b) => a + b, 0);
  if (sum === 0) return [];
  const sorted = Object.entries(totals).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const head = sorted.slice(0, keep).map(([name, bytes]) => ({ name, bytes, share: bytes / sum }));
  const tailBytes = sorted.slice(keep).reduce((total, [, bytes]) => total + bytes, 0);
  if (tailBytes > 0) head.push({ name: 'Other', bytes: tailBytes, share: tailBytes / sum });
  return head;
}

async function collectPullRequests(
  source: GitHubSource,
  username: string,
  window: DayRange,
  log: (message: string) => void,
): Promise<PullRequestMetrics> {
  const range = `${window.start}..${window.end}`;
  let opened: SearchResult<PullRequestSummary>;
  let merged: SearchResult<PullRequestSummary>;
  try {
    opened = await source.searchPullRequests(`author:${username} is:pr is:public created:${range}`);
    merged = await source.searchPullRequests(`author:${username} is:pr is:public is:merged merged:${range}`);
  } catch (error) {
    log(`pull requests unavailable: ${(error as Error).message}`);
    return { status: 'unavailable', opened: null, merged: null, openedExternal: null };
  }
  const prefix = `${username.toLowerCase()}/`;
  const unique = (items: PullRequestSummary[]) => [...new Map(items.map((item) => [item.id, item])).values()];
  const openedItems = unique(opened.items);
  return {
    status: opened.incomplete || merged.incomplete ? 'partial' : 'complete',
    opened: openedItems.length,
    merged: unique(merged.items).length,
    openedExternal: openedItems.filter((item) => !item.repositoryFullName.toLowerCase().startsWith(prefix)).length,
  };
}
