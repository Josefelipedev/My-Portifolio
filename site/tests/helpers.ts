import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseConfig, type PortfolioConfig } from '../src/config.js';
import type { FixtureData } from '../src/github/fixture-source.js';
import type { RepoSummary } from '../src/github/types.js';

export const fixtureData = (): FixtureData =>
  JSON.parse(readFileSync(join(import.meta.dirname, 'fixtures/github.json'), 'utf8'));

export const realConfigRaw = (): Record<string, any> =>
  JSON.parse(readFileSync(join(import.meta.dirname, '../content/portfolio.json'), 'utf8'));

export const config = (overrides: (raw: Record<string, any>) => void = () => {}): PortfolioConfig => {
  const raw = realConfigRaw();
  overrides(raw);
  return parseConfig(raw);
};

export const repo = (id: number, name: string, extra: Partial<RepoSummary> = {}): RepoSummary => ({
  id,
  name,
  fullName: `Josefelipedev/${name}`,
  ownerLogin: 'Josefelipedev',
  description: null,
  htmlUrl: `https://github.com/Josefelipedev/${name}`,
  homepage: null,
  language: 'TypeScript',
  topics: [],
  fork: false,
  archived: false,
  private: false,
  visibility: 'public',
  mirror: false,
  size: 10,
  defaultBranch: 'main',
  stars: 0,
  forks: 0,
  pushedAt: '2026-12-01T00:00:00Z',
  createdAt: '2025-01-01T00:00:00Z',
  ...extra,
});
