import {
  EmptyRepositoryError,
  type CommitSummary,
  type GitHubSource,
  type PullRequestSummary,
  type RepoSummary,
  type SearchResult,
} from './types.js';

const API = 'https://api.github.com';
const MAX_ATTEMPTS = 4;
const REQUEST_TIMEOUT_MS = 20_000;
const MAX_PAGES = 30;

/** Parses the `next` URL out of a GitHub `Link` header. */
export function nextPageUrl(linkHeader: string | null): string | null {
  if (!linkHeader) return null;
  for (const part of linkHeader.split(',')) {
    const match = part.match(/<([^>]+)>\s*;\s*rel="next"/);
    if (match?.[1]) return match[1];
  }
  return null;
}

interface HttpSourceOptions {
  token?: string;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  log?: (message: string) => void;
}

export class HttpGitHubSource implements GitHubSource {
  private readonly fetchImpl: typeof fetch;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly log: (message: string) => void;

  constructor(private readonly options: HttpSourceOptions = {}) {
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
    this.log = options.log ?? ((message) => console.log(message));
  }

  private async request(url: string): Promise<Response> {
    if (new URL(url).origin !== API) throw new Error('Unexpected GitHub pagination origin');
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'static-portfolio-generator',
    };
    if (this.options.token) headers.Authorization = `Bearer ${this.options.token}`;

    for (let attempt = 1; ; attempt++) {
      const response = await this.fetchImpl(url, {
        headers,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      const limited =
        response.status === 429 ||
        (response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0');
      const retryable = limited || response.status >= 500;
      if (!retryable || attempt >= MAX_ATTEMPTS) return response;

      const retryAfter = Number(response.headers.get('retry-after'));
      const reset = Number(response.headers.get('x-ratelimit-reset'));
      let waitMs = 2 ** attempt * 1000;
      if (Number.isFinite(retryAfter) && retryAfter > 0) waitMs = retryAfter * 1000;
      else if (limited && Number.isFinite(reset) && reset > 0) waitMs = Math.max(reset * 1000 - Date.now(), 1000);
      if (waitMs > 120_000) return response; // Do not hang the job for a long reset window.
      this.log(`GitHub ${response.status}, retrying in ${Math.round(waitMs / 1000)} s`);
      await this.sleep(waitMs);
    }
  }

  private async getJson<T>(url: string): Promise<{ body: T; response: Response }> {
    const response = await this.request(url);
    if (!response.ok) {
      throw new Error(`GitHub request failed with ${response.status} for ${new URL(url).pathname}`);
    }
    return { body: (await response.json()) as T, response };
  }

  private async getAllPages<T>(firstUrl: string): Promise<T[]> {
    const items: T[] = [];
    let url: string | null = firstUrl;
    for (let page = 0; url; page++) {
      if (page >= MAX_PAGES) throw new Error(`Too many pages for ${new URL(firstUrl).pathname}`);
      const { body, response }: { body: T[]; response: Response } = await this.getJson<T[]>(url);
      items.push(...body);
      url = nextPageUrl(response.headers.get('link'));
    }
    return items;
  }

  async listOwnedRepos(username: string): Promise<RepoSummary[]> {
    const raw = await this.getAllPages<Record<string, any>>(
      `${API}/users/${encodeURIComponent(username)}/repos?type=owner&per_page=100&sort=pushed`,
    );
    return raw.map((repo) => ({
      id: repo.id,
      name: repo.name,
      fullName: repo.full_name,
      ownerLogin: repo.owner?.login ?? '',
      description: repo.description ?? null,
      htmlUrl: repo.html_url,
      homepage: repo.homepage || null,
      language: repo.language ?? null,
      topics: Array.isArray(repo.topics) ? repo.topics : [],
      fork: Boolean(repo.fork),
      archived: Boolean(repo.archived),
      private: repo.private !== false,
      visibility: repo.visibility ?? 'unknown',
      mirror: Boolean(repo.mirror_url),
      size: repo.size ?? 0,
      defaultBranch: repo.default_branch,
      stars: repo.stargazers_count ?? 0,
      forks: repo.forks_count ?? 0,
      pushedAt: repo.pushed_at ?? null,
      createdAt: repo.created_at,
    }));
  }

  async listCommits(repo: RepoSummary, author: string, since: string, until: string): Promise<CommitSummary[]> {
    const params = new URLSearchParams({ sha: repo.defaultBranch, author, since, until, per_page: '100' });
    const url = `${API}/repos/${repo.fullName}/commits?${params}`;
    const response = await this.request(url);
    if (response.status === 409) throw new EmptyRepositoryError(repo.fullName);
    if (!response.ok) throw new Error(`GitHub request failed with ${response.status} for commits of ${repo.fullName}`);
    const first = (await response.json()) as Record<string, any>[];
    const next = nextPageUrl(response.headers.get('link'));
    const rest = next ? await this.getAllPages<Record<string, any>>(next) : [];
    return [...first, ...rest].map((commit) => ({
      sha: commit.sha,
      date: commit.commit?.committer?.date ?? commit.commit?.author?.date,
    }));
  }

  async languages(repo: RepoSummary): Promise<Record<string, number>> {
    const { body } = await this.getJson<Record<string, number>>(`${API}/repos/${repo.fullName}/languages`);
    return body;
  }

  async searchPullRequests(query: string): Promise<SearchResult<PullRequestSummary>> {
    const items: PullRequestSummary[] = [];
    let incomplete = false;
    let totalCount = 0;
    let url: string | null = `${API}/search/issues?${new URLSearchParams({ q: query, per_page: '100' })}`;
    for (let page = 0; url && page < 10; page++) {
      const { body, response }: { body: Record<string, any>; response: Response } = await this.getJson(url);
      incomplete ||= Boolean(body.incomplete_results);
      totalCount = body.total_count ?? 0;
      for (const item of body.items ?? []) {
        items.push({
          id: item.id,
          repositoryFullName: String(item.repository_url ?? '').replace(`${API}/repos/`, ''),
          createdAt: item.created_at,
          mergedAt: item.pull_request?.merged_at ?? null,
        });
      }
      url = nextPageUrl(response.headers.get('link'));
    }
    // The search API serves at most 1000 results; anything above is not retrievable.
    if (totalCount > items.length) incomplete = true;
    return { items, incomplete, totalCount };
  }
}
