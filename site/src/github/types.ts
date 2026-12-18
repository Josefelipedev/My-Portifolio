/** Minimal shapes of the public GitHub REST responses this generator reads. */

export interface RepoSummary {
  id: number;
  name: string;
  fullName: string;
  ownerLogin: string;
  description: string | null;
  htmlUrl: string;
  homepage: string | null;
  language: string | null;
  topics: string[];
  fork: boolean;
  archived: boolean;
  private: boolean;
  visibility: string;
  mirror: boolean;
  size: number;
  defaultBranch: string;
  stars: number;
  forks: number;
  pushedAt: string | null;
  createdAt: string;
}

export interface CommitSummary {
  sha: string;
  /** Committer date, ISO 8601 in UTC. */
  date: string;
}

export interface PullRequestSummary {
  id: number;
  repositoryFullName: string;
  createdAt: string;
  mergedAt: string | null;
}

export interface SearchResult<T> {
  items: T[];
  incomplete: boolean;
  totalCount: number;
}

export class EmptyRepositoryError extends Error {
  constructor(repo: string) {
    super(`Repository ${repo} is empty`);
  }
}

/** Everything the generator needs from GitHub; the HTTP client and test fakes implement it. */
export interface GitHubSource {
  listOwnedRepos(username: string): Promise<RepoSummary[]>;
  /** Throws EmptyRepositoryError when GitHub confirms the repository has no commits. */
  listCommits(
    repo: RepoSummary,
    author: string,
    since: string,
    until: string,
  ): Promise<CommitSummary[]>;
  languages(repo: RepoSummary): Promise<Record<string, number>>;
  searchPullRequests(query: string): Promise<SearchResult<PullRequestSummary>>;
}
