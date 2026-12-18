import { readFile } from 'node:fs/promises';
import {
  EmptyRepositoryError,
  type CommitSummary,
  type GitHubSource,
  type PullRequestSummary,
  type RepoSummary,
  type SearchResult,
} from './types.js';

/** Synthetic GitHub data for tests and for pull-request builds, which never call the real API. */
export interface FixtureData {
  repos: RepoSummary[];
  /** Commits by repository full name; "empty" means GitHub reports an empty repository, "error" a failed read. */
  commits: Record<string, (CommitSummary & { author: string })[] | 'empty' | 'error'>;
  languages: Record<string, Record<string, number> | 'error'>;
  pullRequests: PullRequestSummary[];
  pullRequestsIncomplete?: boolean;
}

export class FixtureGitHubSource implements GitHubSource {
  constructor(private readonly data: FixtureData) {}

  static async fromFile(path: string): Promise<FixtureGitHubSource> {
    return new FixtureGitHubSource(JSON.parse(await readFile(path, 'utf8')) as FixtureData);
  }

  async listOwnedRepos(): Promise<RepoSummary[]> {
    return this.data.repos;
  }

  async listCommits(repo: RepoSummary, author: string, since: string, until: string): Promise<CommitSummary[]> {
    const commits = this.data.commits[repo.fullName];
    if (commits === 'empty') throw new EmptyRepositoryError(repo.fullName);
    if (commits === 'error') throw new Error(`fixture read failure for ${repo.fullName}`);
    return (commits ?? [])
      .filter((c) => c.author.toLowerCase() === author.toLowerCase() && c.date >= since && c.date <= until)
      .map(({ sha, date }) => ({ sha, date }));
  }

  async languages(repo: RepoSummary): Promise<Record<string, number>> {
    const value = this.data.languages[repo.fullName];
    if (value === 'error') throw new Error(`fixture read failure for ${repo.fullName}`);
    return value ?? {};
  }

  async searchPullRequests(query: string): Promise<SearchResult<PullRequestSummary>> {
    const range = query.match(/(created|merged):(\d{4}-\d{2}-\d{2})\.\.(\d{4}-\d{2}-\d{2})/);
    if (!range) throw new Error(`Unsupported fixture query: ${query}`);
    const [, field, start, end] = range as unknown as [string, 'created' | 'merged', string, string];
    const items = this.data.pullRequests.filter((pr) => {
      const date = field === 'created' ? pr.createdAt : pr.mergedAt;
      return date !== null && date.slice(0, 10) >= start && date.slice(0, 10) <= end;
    });
    return { items, incomplete: Boolean(this.data.pullRequestsIncomplete), totalCount: items.length };
  }
}
