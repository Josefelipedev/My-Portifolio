import { describe, expect, it } from 'vitest';
import { HttpGitHubSource, nextPageUrl } from '../src/github/http-source.js';
import { EmptyRepositoryError } from '../src/github/types.js';
import { repo } from './helpers.js';

const json = (body: unknown, init: ResponseInit = {}) =>
  new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' }, ...init });

describe('nextPageUrl', () => {
  it('reads the next link and ignores the others', () => {
    const header = '<https://api.github.com/x?page=2>; rel="next", <https://api.github.com/x?page=5>; rel="last"';
    expect(nextPageUrl(header)).toBe('https://api.github.com/x?page=2');
    expect(nextPageUrl('<https://api.github.com/x?page=1>; rel="prev"')).toBeNull();
    expect(nextPageUrl(null)).toBeNull();
  });
});

describe('HttpGitHubSource', () => {
  it('never infers public access from omitted visibility or privacy fields', async () => {
    const fetchImpl = async () => json([{ private: false }, { visibility: 'public' }]);
    const repos = await new HttpGitHubSource({ fetchImpl }).listOwnedRepos('u');
    expect(repos.filter((r) => !r.private && r.visibility === 'public')).toEqual([]);
  });

  it('only follows GitHub API links for paginated data', async () => {
    let calls = 0;
    const source = new HttpGitHubSource({
      fetchImpl: async () => {
        calls++;
        return json([], { headers: { link: '<https://example.org/page2>; rel="next"' } });
      },
    });
    await expect(source.listOwnedRepos('u')).rejects.toThrow(/pagination origin/);
    expect(calls).toBe(1);
  });

  it('follows every page of the repository list', async () => {
    const calls: string[] = [];
    const fetchImpl = (async (url: string) => {
      calls.push(url);
      if (!url.includes('page=2')) {
        return json(
          [
            {
              id: 1,
              name: 'a',
              full_name: 'u/a',
              private: false,
              visibility: 'public',
              owner: { login: 'u' },
              default_branch: 'main',
            },
          ],
          {
            headers: { link: '<https://api.github.com/users/u/repos?page=2>; rel="next"' },
          },
        );
      }
      return json([
        {
          id: 2,
          name: 'b',
          full_name: 'u/b',
          owner: { login: 'u' },
          default_branch: 'main',
          visibility: 'private',
          private: true,
        },
      ]);
    }) as typeof fetch;
    const repos = await new HttpGitHubSource({ fetchImpl }).listOwnedRepos('u');
    expect(repos.map((r) => [r.name, r.visibility])).toEqual([
      ['a', 'public'],
      ['b', 'private'],
    ]);
    expect(calls).toHaveLength(2);
  });

  it('waits for Retry-After on 429 and then succeeds', async () => {
    const waits: number[] = [];
    let attempt = 0;
    const fetchImpl = (async () =>
      ++attempt === 1
        ? new Response('', { status: 429, headers: { 'retry-after': '3' } })
        : json({ TypeScript: 10 })) as unknown as typeof fetch;
    const source = new HttpGitHubSource({ fetchImpl, sleep: async (ms) => void waits.push(ms), log: () => {} });
    expect(await source.languages(repo(1, 'a'))).toEqual({ TypeScript: 10 });
    expect(waits).toEqual([3000]);
  });

  it('maps 409 on commits to an empty repository', async () => {
    const fetchImpl = (async () => new Response('', { status: 409 })) as unknown as typeof fetch;
    await expect(
      new HttpGitHubSource({ fetchImpl }).listCommits(
        repo(1, 'a'),
        'u',
        '2026-01-01T00:00:00Z',
        '2026-02-01T00:00:00Z',
      ),
    ).rejects.toBeInstanceOf(EmptyRepositoryError);
  });

  it('reports a failed request without leaking the token', async () => {
    const fetchImpl = (async () => new Response('', { status: 404 })) as unknown as typeof fetch;
    const error = await new HttpGitHubSource({ fetchImpl, token: 'ghp_secretsecretsecret' })
      .languages(repo(1, 'a'))
      .catch((e) => e);
    expect(String(error.message)).toContain('404');
    expect(String(error.message)).not.toContain('ghp_');
  });
});
