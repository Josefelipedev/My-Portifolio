import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { careerLength } from '../src/site/render.js';
import { build } from '../src/build.js';
import { FixtureGitHubSource } from '../src/github/fixture-source.js';
import { checkDist } from '../scripts/check-dist.js';
import { fixtureData, realConfigRaw } from './helpers.js';

const now = new Date('2026-12-18T12:00:00Z');
const configPath = join(import.meta.dirname, '../content/portfolio.json');

async function buildFixture(mutate: (data: ReturnType<typeof fixtureData>) => void = () => {}, cfgPath = configPath) {
  const data = fixtureData();
  mutate(data);
  const outDir = await mkdtemp(join(tmpdir(), 'site-'));
  const result = await build({ configPath: cfgPath, outDir, source: new FixtureGitHubSource(data), now });
  return {
    outDir,
    result,
    en: await readFile(join(outDir, 'index.html'), 'utf8'),
    pt: await readFile(join(outDir, 'pt-BR/index.html'), 'utf8'),
  };
}

describe('build', () => {
  it('writes both languages, assets and nothing private', async () => {
    const { outDir, result, en, pt } = await buildFixture();
    expect(result.files.sort()).toEqual(
      [
        '.nojekyll',
        '404.html',
        'assets/icon.svg',
        'assets/inter.woff2',
        'assets/inter-license.txt',
        'assets/site.css',
        'assets/site.js',
        'index.html',
        'pt-BR/index.html',
        'robots.txt',
        'sitemap.xml',
      ].sort(),
    );
    expect(en).toContain('<html lang="en">');
    expect(pt).toContain('<html lang="pt-BR">');
    expect(pt).toContain('Projetos em destaque');
    expect(en).not.toContain('secret-client-work');
    expect(en).not.toContain('a-fork');
    expect(await checkDist(outDir)).toEqual([]);
  });

  it('escapes third-party repository text', async () => {
    const { en } = await buildFixture((data) => {
      data.repos.find((r) => r.name === 'old-study')!.description =
        '<script>alert(1)</script><img src=x onerror=alert(1)>';
    });
    expect(en).not.toContain('<script>alert');
    expect(en).not.toContain('<img src=x');
    expect(en).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('ships no inline scripts or inline styles, so the strict CSP holds', async () => {
    const { en, pt } = await buildFixture();
    for (const page of [en, pt]) {
      expect(page).not.toMatch(/<script(?![^>]*\bsrc=)[^>]*>/);
      expect(page).not.toMatch(/\sstyle="/);
      expect(page).not.toMatch(/\son[a-z]+="/);
    }
  });

  it('refuses to publish when the inventory fails or comes back empty', async () => {
    await expect(
      buildFixture((data) => {
        data.repos = [];
      }),
    ).rejects.toThrow(/no repositories/);
  });

  it('removes previously featured work when it becomes private, in both languages', async () => {
    const { en, pt } = await buildFixture((data) => {
      const target = data.repos.find((r) => r.name === 'cleancast')!;
      target.private = true;
      target.visibility = 'private';
    });
    for (const page of [en, pt]) {
      expect(page.toLowerCase()).not.toContain('cleancast');
      expect(page).toContain('Mini Sentry');
    }
  });

  it('shows the contact email only when the config approves one', async () => {
    const { en } = await buildFixture();
    expect(en).not.toContain('mailto:');
    const raw = realConfigRaw();
    raw.links.email = 'hello@example.org';
    const dir = await mkdtemp(join(tmpdir(), 'cfg-'));
    const path = join(dir, 'portfolio.json');
    await writeFile(path, JSON.stringify(raw));
    const withEmail = await buildFixture(() => {}, path);
    expect(withEmail.en).toContain('mailto:hello@example.org');
  });

  it('puts what a recruiter looks for first: availability, role, contact, education', async () => {
    const { en, pt } = await buildFixture();
    expect(en).toContain('Open to backend and full-stack roles');
    expect(pt).toContain('Aberto a vagas de back-end e full-stack');
    expect(en.indexOf('id="work"')).toBeLessThan(en.indexOf('id="activity"'));
    expect(en.indexOf('id="experience"')).toBeLessThan(en.indexOf('id="work"'));
    expect(en).toContain('Message me on LinkedIn');
    expect(en).toContain('Universidade do Algarve');
    expect(pt).toContain('Cursos e certificados');
    expect(pt).toContain('Competências técnicas');
  });

  it('hides the availability badge when the config leaves it out', async () => {
    const raw = realConfigRaw();
    delete raw.profile.availability;
    const dir = await mkdtemp(join(tmpdir(), 'cfg-'));
    const path = join(dir, 'portfolio.json');
    await writeFile(path, JSON.stringify(raw));
    const { en } = await buildFixture(() => {}, path);
    expect(en).not.toContain('class="available"');
  });

  it('lists every public project once and keeps the remaining catalog accessible without JS', async () => {
    const { en, pt, result } = await buildFixture();
    for (const page of [en, pt]) {
      expect(page).toContain('<details id="projects"');
      expect(page).toContain('data-filters hidden');
      for (const { repo } of result.catalog.entries) {
        expect(page.toLowerCase().split(`href="${repo.htmlUrl.toLowerCase()}"`)).toHaveLength(2);
      }
      expect(page.match(/class="card project"/g)).toHaveLength(
        result.catalog.entries.length - result.config.featured.length,
      );
      expect(page).not.toContain('class="stats"');
      expect(page).not.toContain('id="method"');
    }
    expect(en).toContain('More projects (1)');
    expect(pt).toContain('Outros projetos (1)');
  });

  it('keeps the projects section and direct links usable when no featured project is public', async () => {
    const { en, pt } = await buildFixture((data) => {
      data.repos = data.repos.filter((repo) => repo.name === 'old-study');
    });
    for (const page of [en, pt]) {
      expect(page).toContain('id="work"');
      expect(page).toContain('<div id="projects">');
      expect(page).not.toContain('class="feature"');
      expect(page).toContain('old-study');
    }
  });
});

describe('checkDist', () => {
  it('flags credentials, internal addresses, legacy hosts and unapproved emails', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dist-'));
    await writeFile(
      join(dir, 'index.html'),
      'ghp_' + 'a'.repeat(30) + ' 10.66.66.1 https://api-portfolio.josefelipedev.com x@y.com',
    );
    await writeFile(join(dir, 'data.json'), '{}');
    const problems = await checkDist(dir);
    expect(problems.join('\n')).toMatch(/GitHub token/);
    expect(problems.join('\n')).toMatch(/private address/);
    expect(problems.join('\n')).toMatch(/legacy API host/);
    expect(problems.join('\n')).toMatch(/unapproved email/);
    expect(problems.join('\n')).toMatch(/data.json: file type not allowed/);
  });
});

it('counts calendar months from the first development role without double-counting concurrent jobs', () => {
  expect(careerLength('2023-04', '2026-12-22', 'pt-BR')).toBe('3 anos e 8 meses');
  expect(careerLength('2023-04', '2024-04-04', 'en')).toBe('1 yr');
  expect(careerLength('2023-12', '2024-01-02', 'pt-BR')).toBe('1 mês');
});
it('shows current employment and keeps activity controls independent', async () => {
  const { en, pt } = await buildFixture();
  for (const page of [en, pt]) {
    expect(page).toContain('Angry Ventures');
    expect(page).toContain('Freelance');
    expect(page.match(/<h3>Tallk\.me<\/h3>/g)).toHaveLength(1);
    expect(page.match(/class="when"/g)).toHaveLength(7);
    expect(page.match(/class="job-role"/g)).toHaveLength(7);
    expect(page).toContain('<details class="earlier">');
    expect(page.match(/datetime="2026-01"/g)).toHaveLength(2);
    expect(page).toContain('class="calendar"');
    expect(page).not.toContain('2026-08</time>');
  }
});

it('shows elapsed months without publishing the GitHub signup date', async () => {
  expect(careerLength('2021-03-18', '2026-12-17T23:59:59Z', 'pt-BR')).toBe('5 anos e 8 meses');
  expect(careerLength('2021-03-18', '2026-12-18T00:00:00Z', 'en')).toBe('5 yrs 9 mos');
  const { en, pt } = await buildFixture();
  expect(pt).toContain('Jornada como desenvolvedor');
  expect(pt).not.toContain('No GitHub desde');
  expect(pt).not.toContain('18 de mar. de 2021');
  expect(pt).toContain('5 anos e 9 meses');
  expect(en).toContain('Developer journey');
  expect(en).not.toContain('On GitHub since');
  expect(en).not.toContain('Mar 18, 2021');
  for (const page of [pt, en]) expect(page).not.toContain('2021-03-18');
  expect(en).toContain('5 yrs 9 mos');
});

it('keeps dates on individual roles without repeating the start date above the timeline', async () => {
  const { en, pt } = await buildFixture();
  expect(pt).not.toContain('Comecei a trabalhar como desenvolvedor');
  expect(en).not.toContain('My first developer role began');
  for (const page of [pt, en]) {
    expect(page).toMatch(/id="experience-title">[^<]+<\/h2>\s*<\/div>\s*<div class="experience-grid">/);
    expect(page).toContain('<time datetime="2023-04">');
  }
});
