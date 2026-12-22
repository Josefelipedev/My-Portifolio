import { describe, expect, it } from 'vitest';
import { buildCatalog } from '../src/github/catalog.js';
import { FixtureGitHubSource } from '../src/github/fixture-source.js';
import { collectActivity, computeRanges, topLanguages } from '../src/github/metrics.js';
import { config, repo } from './helpers.js';

const now = new Date('2026-12-18T12:00:00Z');
const minimal = () =>
  config((raw) => {
    raw.featured = [];
  });

describe('computeRanges', () => {
  it('ends the window yesterday so the day in progress never counts', () => {
    const { window, previousWindow, history } = computeRanges(now, 90, 365);
    expect(window).toEqual({ start: '2026-09-19', end: '2026-12-17', days: 90 });
    expect(previousWindow).toEqual({ start: '2026-06-21', end: '2026-09-18', days: 90 });
    expect(history).toEqual({ start: '2025-12-18', end: '2026-12-17', days: 365 });
  });
});

describe('collectActivity', () => {
  // The worked example from the plan: two eligible projects with 3 and 2 commits of mine on the
  // same two days, 4 commits by someone else and 1 excluded fork -> 5 commits, 2 days, 2 projects.
  const data = () => ({
    repos: [repo(1, 'alpha'), repo(2, 'beta'), repo(3, 'forked', { fork: true })],
    commits: {
      'Josefelipedev/alpha': [
        { sha: 'a1', date: '2026-12-01T10:00:00Z', author: 'Josefelipedev' },
        { sha: 'a2', date: '2026-12-01T11:00:00Z', author: 'Josefelipedev' },
        { sha: 'a3', date: '2026-12-02T10:00:00Z', author: 'Josefelipedev' },
        { sha: 'o1', date: '2026-12-01T10:00:00Z', author: 'other' },
        { sha: 'o2', date: '2026-12-02T10:00:00Z', author: 'other' },
      ],
      'Josefelipedev/beta': [
        { sha: 'b1', date: '2026-12-01T09:00:00Z', author: 'Josefelipedev' },
        { sha: 'b2', date: '2026-12-02T09:00:00Z', author: 'Josefelipedev' },
        { sha: 'o3', date: '2026-12-01T10:00:00Z', author: 'other' },
        { sha: 'o4', date: '2026-12-02T10:00:00Z', author: 'other' },
      ],
      'Josefelipedev/forked': [{ sha: 'f1', date: '2026-12-01T10:00:00Z', author: 'Josefelipedev' }],
    } as Record<string, any>,
    languages: {},
    pullRequests: [],
  });

  it('matches the plan example: 5 commits, 2 active days, 2 active projects', async () => {
    const cfg = minimal();
    const d = data();
    const activity = await collectActivity(new FixtureGitHubSource(d), buildCatalog(d.repos, cfg), cfg, now);
    expect(activity.commits).toMatchObject({ status: 'complete', current: 5, activeDays: 2, activeProjects: 2, previous: 0 });
    expect(activity.commits.daily?.['2026-12-01']).toBe(3);
    expect(activity.projectDays).toEqual({ 'josefelipedev/alpha':2, 'josefelipedev/beta':2 });
    expect(activity.eligibleCount).toBe(2);
  });

  it('hides totals when one repository cannot be read instead of under-counting', async () => {
    const cfg = minimal();
    const d = data();
    d.commits['Josefelipedev/beta'] = 'error';
    const activity = await collectActivity(new FixtureGitHubSource(d), buildCatalog(d.repos, cfg), cfg, now);
    expect(activity.commits).toMatchObject({ status: 'partial', current: null, activeDays: null, daily: null });
    expect(activity.commits.failedRepos).toEqual(['Josefelipedev/beta']);
    expect(activity.history).toBeNull();
  });

  it('treats a confirmed empty repository as zero commits, not as a failure', async () => {
    const cfg = minimal();
    const d = data();
    d.commits['Josefelipedev/beta'] = 'empty';
    const activity = await collectActivity(new FixtureGitHubSource(d), buildCatalog(d.repos, cfg), cfg, now);
    expect(activity.commits).toMatchObject({ status: 'complete', current: 3, activeProjects: 1 });
  });

  it('counts pull requests and separates external ones', async () => {
    const cfg = minimal();
    const d = { ...data(), pullRequests: [
      { id: 1, repositoryFullName: 'Josefelipedev/alpha', createdAt: '2026-12-01T00:00:00Z', mergedAt: '2026-12-02T00:00:00Z' },
      { id: 2, repositoryFullName: 'acme/lib', createdAt: '2026-11-01T00:00:00Z', mergedAt: null },
      { id: 3, repositoryFullName: 'acme/lib', createdAt: '2026-01-01T00:00:00Z', mergedAt: null },
    ] };
    const activity = await collectActivity(new FixtureGitHubSource(d), buildCatalog(d.repos, cfg), cfg, now);
    expect(activity.pullRequests).toEqual({ status: 'complete', opened: 2, merged: 1, openedExternal: 1 });
  });
});

describe('topLanguages', () => {
  it('keeps the largest languages and folds the tail into Other', () => {
    const shares = topLanguages({ A: 50, B: 30, C: 15, D: 5 }, 2);
    expect(shares.map((s) => [s.name, s.share])).toEqual([['A', 0.5], ['B', 0.3], ['Other', 0.2]]);
  });
});
