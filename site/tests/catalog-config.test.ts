import { describe, expect, it } from 'vitest';
import { parseConfig } from '../src/config.js';
import { buildCatalog } from '../src/github/catalog.js';
import { config, realConfigRaw, repo } from './helpers.js';

describe('parseConfig', () => {
  it('accepts the committed public config', () => {
    expect(() => parseConfig(realConfigRaw())).not.toThrow();
  });

  it('rejects unknown fields at any depth, so private data cannot slip into the export', () => {
    const top = realConfigRaw();
    top.wakatimeKey = 'x';
    expect(() => parseConfig(top)).toThrow(/wakatimeKey|Unrecognized/);
    const nested = realConfigRaw();
    nested.profile.phone = '+351 900 000 000';
    expect(() => parseConfig(nested)).toThrow(/profile/);
  });

  it('rejects non-https links and featured repositories owned by someone else', () => {
    const http = realConfigRaw();
    http.links.linkedin = 'http://example.com';
    expect(() => parseConfig(http)).toThrow(/links.linkedin/);
    const foreign = realConfigRaw();
    foreign.featured[0].repository = 'someone/else';
    expect(() => parseConfig(foreign)).toThrow(/not owned/);
  });

  it('requires both languages for every editorial text', () => {
    const raw = realConfigRaw();
    delete raw.profile.headline['pt-BR'];
    expect(() => parseConfig(raw)).toThrow(/headline/);
  });
});

describe('buildCatalog', () => {
  it('only keeps public repositories owned by the user and explains every exclusion', () => {
    const cfg = config((raw) => {
      raw.catalog.exclude = ['hidden-by-name', 77];
      raw.catalog.categories = { 'team-work': 'team' };
    });
    const catalog = buildCatalog(
      [
        repo(1, 'kept'),
        repo(2, 'team-work'),
        repo(3, 'private-one', { private: true, visibility: 'private' }),
        repo(4, 'foreign', { ownerLogin: 'acme', fullName: 'acme/foreign' }),
        repo(5, 'Josefelipedev'),
        repo(6, 'empty', { size: 0 }),
        repo(7, 'mirror', { mirror: true }),
        repo(8, 'hidden-by-name'),
        repo(77, 'hidden-by-id'),
        repo(9, 'forked', { fork: true }),
        repo(10, 'old', { archived: true }),
        repo(1, 'kept-duplicate'),
      ],
      cfg,
    );
    expect(catalog.entries.map((e) => [e.repo.name, e.category])).toEqual([
      ['kept', 'authored'],
      ['team-work', 'team'],
    ]);
    expect(catalog.excluded).toEqual({
      notPublic: 2, profile: 1, mirror: 1, empty: 1, config: 2, fork: 1, archived: 1, notAllowlisted: 0,
    });
  });

  it('honours allowlist mode', () => {
    const cfg = config((raw) => {
      raw.catalog.mode = 'allowlist';
      raw.catalog.allowlist = ['b'];
    });
    const catalog = buildCatalog([repo(1, 'a'), repo(2, 'b')], cfg);
    expect(catalog.entries.map((e) => e.repo.name)).toEqual(['b']);
  });
});
