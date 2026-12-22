import type { Category, PortfolioConfig } from '../config.js';
import type { RepoSummary } from './types.js';

export interface CatalogEntry {
  repo: RepoSummary;
  category: Category;
}

export interface Catalog {
  entries: CatalogEntry[];
  /** Repositories left out, by reason, so the page can explain why totals differ from the profile. */
  excluded: Record<'notPublic' | 'profile' | 'mirror' | 'empty' | 'config' | 'fork' | 'archived' | 'notAllowlisted', number>;
}

/**
 * Decides which repositories the public page may show. Only public repositories owned by
 * the configured user pass; anything private, foreign or unconfirmed is dropped.
 */
export function buildCatalog(repos: RepoSummary[], config: PortfolioConfig): Catalog {
  const username = config.username.toLowerCase();
  const { catalog } = config;
  const excludedNames = new Set(catalog.exclude.filter((v) => typeof v === 'string').map((v) => String(v).toLowerCase()));
  const excludedIds = new Set(catalog.exclude.filter((v) => typeof v === 'number'));
  const allowlist = new Set(catalog.allowlist.map((name) => name.toLowerCase()));

  const excluded: Catalog['excluded'] = {
    notPublic: 0,
    profile: 0,
    mirror: 0,
    empty: 0,
    config: 0,
    fork: 0,
    archived: 0,
    notAllowlisted: 0,
  };
  const entries: CatalogEntry[] = [];
  const seenIds = new Set<number>();

  for (const repo of repos) {
    const name = repo.name.toLowerCase();
    if (seenIds.has(repo.id)) continue;
    seenIds.add(repo.id);

    if (repo.private !== false || repo.visibility !== 'public' || repo.ownerLogin.toLowerCase() !== username || repo.fullName.toLowerCase() !== username + '/' + name) {
      excluded.notPublic++;
    } else if (name === username) {
      excluded.profile++;
    } else if (repo.mirror) {
      excluded.mirror++;
    } else if (repo.size === 0) {
      excluded.empty++;
    } else if (excludedNames.has(name) || excludedIds.has(repo.id)) {
      excluded.config++;
    } else if (repo.fork && !catalog.includeForks) {
      excluded.fork++;
    } else if (repo.archived && !catalog.includeArchived) {
      excluded.archived++;
    } else if (catalog.mode === 'allowlist' && !allowlist.has(name)) {
      excluded.notAllowlisted++;
    } else {
      const category = catalog.categories[repo.name] ?? (repo.fork ? 'external' : 'authored');
      entries.push({ repo, category });
    }
  }

  entries.sort((a, b) => (b.repo.pushedAt ?? '').localeCompare(a.repo.pushedAt ?? ''));
  return { entries, excluded };
}
