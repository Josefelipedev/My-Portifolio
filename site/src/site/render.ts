import { previewArt, stackArt } from './illustrations.js';
import { describe } from './summaries.js';
import type { Language, PortfolioConfig } from '../config.js';
import type { Catalog, CatalogEntry } from '../github/catalog.js';
import type { ActivityModel, Coverage } from '../github/metrics.js';
import { html, safeUrl, type Markup } from './html.js';
import { formatCollected, formatDay, formatMonth, formatNumber, translator, type Translate } from './i18n.js';
import { icons } from './icons.js';

export interface PageInput {
  config: PortfolioConfig;
  catalog: Catalog;
  activity: ActivityModel;
  lang: Language;
}

/** Path of each language's page, relative to the site root. */
export const LANGUAGE_PATHS: Record<Language, string> = { en: '', 'pt-BR': 'pt-BR/' };

/** Catalog cards shown before the "show all" disclosure. */
const CATALOG_PREVIEW = 6;

export function renderPage({ config, catalog, activity, lang }: PageInput): string {
  const t = translator(lang);
  const root = lang === 'en' ? '' : '../';
  const canonical = new URL(LANGUAGE_PATHS[lang], ensureSlash(config.siteUrl)).toString();
  const title = `${config.profile.name} · ${config.profile.role[lang]}`;
  const description = config.profile.headline[lang];

  const page = html`<!DOCTYPE html>
    <html lang="${lang}">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta
          http-equiv="Content-Security-Policy"
          content="default-src 'none'; style-src 'self'; font-src 'self'; script-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'"
        />
        <meta name="referrer" content="strict-origin-when-cross-origin" />
        <title>${title}</title>
        <meta name="description" content="${description}" />
        <link rel="canonical" href="${canonical}" />
        ${languageAlternates(config)}
        <meta property="og:type" content="profile" />
        <meta property="og:title" content="${title}" />
        <meta property="og:description" content="${description}" />
        <meta property="og:url" content="${canonical}" />
        <meta name="theme-color" content="#fafbf7" />
        <link rel="icon" href="${root}assets/icon.svg" type="image/svg+xml" />
        <link rel="preload" href="${root}assets/inter.woff2" as="font" type="font/woff2" crossorigin />
        <link rel="stylesheet" href="${root}assets/site.css" />
        <script src="${root}assets/site.js" defer></script>
      </head>
      <body id="top">
        <a class="skip" href="#main">${t('nav.skip')}</a>
        ${header(config, lang, t, root)}
        <main id="main">
          ${hero(config, lang, t, activity)} ${featured(config, lang, t, activity)}
          ${experienceSection(config, lang, t)} ${skillsSection(config, lang, t)}
          ${activitySection(activity, lang, t, config.activity.showCalendar)}
          ${projectsSection(config, catalog, lang, t)} ${contactSection(config, lang, t)}
        </main>
        <footer class="footer">
          <div class="wrap footer-inner">
            <p>
              © ${new Date(activity.collectedAt).getUTCFullYear()} ${config.profile.name} ·
              ${t('footer.updated', { date: formatCollected(activity.collectedAt, lang) })} ${t('footer.source')}
            </p>
            <a href="#top">${t('footer.top')}</a>
          </div>
        </footer>
      </body>
    </html> `;
  return page.value;
}

function ensureSlash(url: string): string {
  return url.endsWith('/') ? url : `${url}/`;
}

function languageAlternates(config: PortfolioConfig): Markup {
  const base = ensureSlash(config.siteUrl);
  return html`${(Object.keys(LANGUAGE_PATHS) as Language[]).map(
      (lang) =>
        html`<link rel="alternate" hreflang="${lang}" href="${new URL(LANGUAGE_PATHS[lang], base).toString()}" /> `,
    )}<link rel="alternate" hreflang="x-default" href="${base}" />`;
}

function header(config: PortfolioConfig, lang: Language, t: Translate, root: string): Markup {
  const alt = lang === 'en' ? 'pt-BR' : 'en';
  return html`<header class="masthead">
    <div class="wrap header-inner">
      <a class="brand" href="#top"
        ><img src="${root}assets/icon.svg" width="38" height="38" alt="" />${config.profile.name}</a
      >
      <nav class="sections" aria-label="${t('nav.label')}">
        <a href="#work">${t('nav.work')}</a>
        <a href="#experience">${t('nav.experience')}</a>
        <a href="#skills">${t('nav.skills')}</a>
        <a href="#activity">${t('nav.activity')}</a>
      </nav>
      <div class="controls">
        <div class="language" role="group" aria-label="${t('lang.switchLabel')}">
          ${(['en', 'pt-BR'] as const).map((code) => {
            const label = code === 'en' ? 'EN' : 'PT';
            return code === lang
              ? html`<span aria-current="true">${label}</span>`
              : html`<a
                  data-lang-switch
                  hreflang="${alt}"
                  lang="${alt}"
                  aria-label="${alt === 'en' ? 'English' : 'Português'}"
                  href="${alt === 'en' ? '../' : 'pt-BR/'}"
                  >${label}</a
                >`;
          })}
        </div>
        <a class="button compact" href="#contact">${t('nav.contact')} ${icons.external}</a>
      </div>
    </div>
  </header>`;
}

export function careerLength(since: string, asOf: string, lang: Language): string {
  const month = (s: string) => Number(s.slice(0, 4)) * 12 + Number(s.slice(5, 7));
  // The account has an exact date. Employment dates are only known to the month.
  const partial = since.length === 10 && Number(asOf.slice(8, 10)) < Number(since.slice(8, 10));
  const elapsed = Math.max(0, month(asOf) - month(since) - Number(partial));
  const years = Math.floor(elapsed / 12),
    months = elapsed % 12;
  const en = lang === 'en';
  const unit = (count: number, one: string, many: string) => count + ' ' + (count === 1 ? one : many);
  return [
    years ? unit(years, en ? 'yr' : 'ano', en ? 'yrs' : 'anos') : '',
    months || years === 0 ? unit(months, en ? 'mo' : 'mês', en ? 'mos' : 'meses') : '',
  ]
    .filter(Boolean)
    .join(' ');
}

function hero(config: PortfolioConfig, lang: Language, t: Translate, activity: ActivityModel) {
  const en = lang === 'en',
    p = config.profile,
    { commits, window } = activity;
  const since = p.githubSince ?? p.developmentSince;
  const sinceLabel = p.githubSince
    ? (en ? 'On GitHub since ' : 'No GitHub desde ') + formatDay(p.githubSince, lang)
    : en ? 'Since my first developer role' : 'Desde o início como desenvolvedor';
  const badge = p.availability?.[lang].split(' · ')[0];
  const metrics = [
    ...(since
      ? [
          [
            careerLength(since, activity.collectedAt, lang),
            sinceLabel,
          ],
        ]
      : []),
    [formatNumber(activity.catalogCount, lang), en ? 'Public projects' : 'Projetos públicos'],
    ...(commits.current === null || commits.activeDays === null
      ? []
      : [
          [
            formatNumber(commits.current, lang),
            en ? `Commits in ${window.days} days` : `Commits em ${window.days} dias`,
          ],
          [
            formatNumber(commits.activeDays, lang),
            en ? `Days with commits in ${window.days} days` : `Dias com commits em ${window.days} dias`,
          ],
        ]),
  ];
  return html`<div class="wrap">
    <div class="hero">
      <div class="hero-copy">
        <div class="eyebrow">
          ${badge ? html`<span class="available"><span class="dot"></span>${badge}</span>` : ''}
          ${p.location ? html`<span class="location">${icons.pin}${p.location[lang]}</span>` : ''}
        </div>
        <h1>${p.name}<span>.</span></h1>
        <p class="role">${p.role[lang]}</p>
        <p class="lead">${p.intro[lang]}</p>
        <div class="actions">
          <a class="button primary" href="#work">${t('hero.viewWork')} ${icons.arrowDown}</a>
          ${config.links.linkedin ? html`<a class="button ghost" href="${config.links.linkedin}">${icons.linkedin}LinkedIn</a>` : ''}
          <a class="social" aria-label="GitHub" href="${config.links.github}">${icons.github}</a>
        </div>
      </div>
      <div class="hero-visual">${stackArt()}</div>
    </div>
    <dl class="overview">
      ${metrics.map(
        ([value, label]) =>
          html`<div>
            <dt>${label}</dt>
            <dd>${value}</dd>
          </div>`,
      )}
    </dl>
  </div>`;
}

function sectionHead(id: string, title: string, intro?: string): Markup {
  return html`<div class="section-head">
    <h2 id="${id}-title">${title}</h2>
    ${intro ? html`<p>${intro}</p>` : ''}
  </div>`;
}

function featured(config: PortfolioConfig, lang: Language, t: Translate, activity: ActivityModel) {
  if (!config.featured.length) return html``;
  return html`<section class="section wrap" id="work" aria-labelledby="work-title">
    <div class="split-title">
      <h2 id="work-title">${t('work.title')}</h2>
      <a href="#projects" class="text-link"
        >${lang === 'en' ? 'All projects' : 'Todos os projetos'} (${activity.catalogCount}) ${icons.arrowDown}</a
      >
    </div>
    <div class="featured">
      ${config.featured.map((f) => {
        const days = activity.projectDays[f.repository.toLowerCase()];
        const window = activity.window.days;
        return html`<article class="feature">
          <div class="art">${previewArt(f.repository)}</div>
          <div class="feature-body">
            <p class="caption">${f.role[lang]}</p>
            <h3>${f.title}</h3>
            <p class="summary">${f.summary[lang]}</p>
            <p class="chips">${f.stack.map((name) => html`<span>${name}</span>`)}</p>
            ${days ? html`<p class="activity-note">${lang === 'en' ? `${days} active ${days === 1 ? 'day' : 'days'} in the last ${window} days` : `${days} ${days === 1 ? 'dia ativo' : 'dias ativos'} nos últimos ${window} dias`}</p>` : ''}
            <div class="feature-links">
              <a class="text-link" href="https://github.com/${f.repository}">${t('work.code')} ${icons.external}</a>
              ${f.demoUrl ? html`<a class="text-link" href="${f.demoUrl}">${t('work.demo')} ${icons.external}</a>` : ''}
            </div>
          </div>
        </article>`;
      })}
    </div>
  </section>`;
}

function period(start: string, end: string | null, lang: Language, ongoing: string): Markup {
  return html`<time datetime="${start}">${formatMonth(start, lang)}</time> –
    ${end ? html`<time datetime="${end}">${formatMonth(end, lang)}</time>` : ongoing}`;
}

function experienceSection(config: PortfolioConfig, lang: Language, t: Translate): Markup {
  if (config.experience.length === 0 && config.education.length === 0) return html``;
  const start = config.profile.developmentSince;
  const intro = start && config.profile.githubSince
    ? (lang === 'en' ? 'My first developer role began in ' : 'Comecei a trabalhar como desenvolvedor em ') +
      new Intl.DateTimeFormat(lang, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(start + '-01T00:00:00Z')) + '.'
    : undefined;
  return html`<section id="experience" class="section" aria-labelledby="experience-title">
    <div class="wrap">
      ${sectionHead('experience', t('experience.title'), intro)}
      <div class="experience-grid">
        <div>
          ${[config.experience.slice(0, 4), config.experience.slice(4)].map((items, i) => {
            const list = html`<ol class="timeline" start="${i * 4 + 1}">
              ${items.map(
                (item) =>
                  html`<li class="job">
                    <p class="when">${period(item.start, item.end, lang, t('experience.present'))}</p>
                    <h3>${item.organization}</h3>
                    <p class="job-role">${item.title[lang]}</p>
                    <p>${item.summary[lang]}</p>
                  </li>`,
              )}
            </ol>`;
            return i === 0
              ? list
              : items.length
                ? html`<details class="earlier">
                    <summary>${lang === 'en' ? 'Earlier roles' : 'Experiências anteriores'} (${items.length})</summary>
                    ${list}
                  </details>`
                : '';
          })}
        </div>
        <aside class="side">
          <div class="card">
            <h3 class="with-icon">${icons.globe}${t('hero.languages')}</h3>
            <ul class="plain">
              ${config.profile.spokenLanguages.map((l) => html`<li><strong>${l.name[lang]}</strong> · ${l.level[lang]}</li>`)}
            </ul>
          </div>
          ${
            config.education.length
              ? html`<div class="card">
                  <h3 class="with-icon">${icons.cap}${t('experience.educationTitle')}</h3>
                  <ul class="plain">
                    ${config.education.map(
                      (e) =>
                        html`<li>
                          <strong>${e.title[lang]}</strong><br /><span class="muted"
                            >${e.institution} · ${period(e.start, e.end, lang, t('experience.inProgress'))}</span
                          >
                        </li>`,
                    )}
                  </ul>
                </div>`
              : ''
          }
          ${
            config.certifications.length
              ? html`<div class="card">
                  <h3 class="with-icon">${icons.award}${t('experience.certificationsTitle')}</h3>
                  <ul class="plain">
                    ${config.certifications.map(
                      (c) =>
                        html`<li>
                          <strong>${c.name}</strong><br /><span class="muted"
                            >${c.issuer} · <time datetime="${c.date}">${formatMonth(c.date, lang)}</time></span
                          >
                        </li>`,
                    )}
                  </ul>
                </div>`
              : ''
          }
        </aside>
      </div>
    </div>
  </section>`;
}

function skillsSection(config: PortfolioConfig, lang: Language, t: Translate): Markup {
  if (config.skills.length === 0) return html``;
  return html`<section id="skills" class="section" aria-labelledby="skills-title">
    <div class="wrap">
      ${sectionHead('skills', t('skills.title'))}
      <div class="skills">
        ${config.skills.map(
          (group) =>
            html`<div class="card">
              <h3>${group.category[lang]}</h3>
              <p class="chips">${group.items.map((s) => html`<span class="chip">${s}</span>`)}</p>
            </div>`,
        )}
      </div>
    </div>
  </section>`;
}

function stat(label: string, value: number | null, lang: Language, t: Translate, note?: string): Markup {
  return html`<div class="stat">
    <dt>${label}</dt>
    <dd>
      <span class="value">${value === null ? t('activity.unavailable') : formatNumber(value, lang)}</span
      >${note ? html`<span class="note">${note}</span>` : ''}
    </dd>
  </div>`;
}

function partial(status: Coverage, t: Translate): string | undefined {
  return status === 'partial' ? t('activity.partial') : undefined;
}

function activitySection(activity: ActivityModel, lang: Language, t: Translate, showCalendar: boolean): Markup {
  const { commits, pullRequests, window } = activity;
  return html`<section id="activity" class="section" aria-labelledby="activity-title">
    <div class="wrap">
      ${sectionHead('activity', t('activity.title'), `${t('activity.period', { days: window.days, start: formatDay(window.start, lang), end: formatDay(window.end, lang) })} ${t('activity.collected', { date: formatCollected(activity.collectedAt, lang) })}`)}
      <dl class="stats">
        ${stat(t('activity.commits'), commits.current, lang, t)}
        ${stat(t('activity.activeDays'), commits.activeDays, lang, t)}
        ${stat(t('activity.activeProjects'), commits.activeProjects, lang, t)}
        ${stat(t('activity.prsMerged'), pullRequests.merged, lang, t, partial(pullRequests.status, t))}
      </dl>
      ${commits.status !== 'complete' ? html`<p class="notice">${t('activity.unavailableNote')}</p>` : ''}
      <div class="activity-grid">
        ${showCalendar ? calendar(activity, lang, t) : ''}
        <div class="activity-detail">${languages(activity, lang, t)} ${recent(activity, lang, t)}</div>
      </div>
      <details class="method" id="method">
        <summary>${t('activity.howTitle')}</summary>
        <ul>
          <li>${t('activity.how1')}</li>
          <li>${t('activity.how2')}</li>
          <li>${t('activity.how3')}</li>
          <li>${t('activity.how4')}</li>
          <li>${t('activity.how5', { version: activity.metricsVersion })}</li>
        </ul>
      </details>
    </div>
  </section>`;
}

function calendar(activity: ActivityModel, lang: Language, t: Translate): Markup {
  const { history, commits } = activity;
  if (!history || !commits.daily) return html``;
  const days: { day: string; count: number }[] = [];
  for (let i = 0; i < history.days; i++) {
    const day = new Date(Date.parse(`${history.start}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10);
    days.push({ day, count: commits.daily[day] ?? 0 });
  }
  const total = days.reduce((sum, d) => sum + d.count, 0);
  const active = days.filter((d) => d.count > 0).length;
  const max = Math.max(1, ...days.map((d) => d.count));
  const level = (count: number) => (count === 0 ? 0 : Math.min(4, Math.ceil(Math.sqrt(count / max) * 4)));
  const firstWeekday = new Date(`${history.start}T00:00:00Z`).getUTCDay();

  const weeks: { start: string; count: number }[] = [];
  days.forEach((d, i) => {
    const index = Math.floor((i + firstWeekday) / 7);
    weeks[index] ??= { start: d.day, count: 0 };
    weeks[index]!.count += d.count;
  });

  return html`<figure class="calendar">
    <figcaption>
      <h3>${t('activity.calendarTitle', { days: history.days })}</h3>
      <p class="muted">
        ${t('activity.calendarSummary', { commits: formatNumber(total, lang), activeDays: active, start: formatDay(history.start, lang), end: formatDay(history.end, lang) })}
      </p>
    </figcaption>
    <div class="grid" aria-hidden="true">
      ${Array.from({ length: firstWeekday }, () => html`<span class="pad"></span>`)}${days.map((d) => html`<span class="l${level(d.count)}" title="${formatDay(d.day, lang)}: ${d.count}"></span>`)}
    </div>
    <details>
      <summary>${t('activity.weeklyTable')}</summary>
      <table>
        <thead>
          <tr>
            <th scope="col">${t('activity.weekOf')}</th>
            <th scope="col">${t('activity.commitsColumn')}</th>
          </tr>
        </thead>
        <tbody>
          ${weeks.map(
            (w) =>
              html`<tr>
                <td>${formatDay(w.start, lang)}</td>
                <td>${w.count}</td>
              </tr>`,
          )}
        </tbody>
      </table>
    </details>
  </figure>`;
}

function languages(activity: ActivityModel, lang: Language, t: Translate): Markup {
  const { shares, status } = activity.languages;
  if (status === 'unavailable' || shares.length === 0) return html``;

  return html`<div class="languages">
    <h3>
      ${t('activity.languagesTitle')}${status === 'partial' ? html` <small>(${t('activity.partial')})</small>` : ''}
    </h3>
    <ul>
      ${shares.map(
        (s) =>
          html`<li>
            <span class="lang-name">${s.name === 'Other' ? t('activity.other') : s.name}</span
            ><progress aria-hidden="true" max="1" value="${s.share}"></progress
            ><span class="lang-share"
              >${new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 1 }).format(s.share)}</span
            >
          </li>`,
      )}
    </ul>
    <p class="muted small">${t('activity.languagesNote')}</p>
  </div>`;
}

function recent(activity: ActivityModel, lang: Language, t: Translate): Markup {
  return html`<div class="recent">
    <h3>${t('recent.title')}</h3>
    ${
      activity.recent.length === 0
        ? html`<p class="muted">${t('recent.empty')}</p>`
        : html`<ol>
            ${activity.recent.map(
              (r) =>
                html`<li>
                  <a href="${safeUrl(r.url) ?? '#projects'}">${r.name}</a
                  ><span class="muted small"
                    >${t('recent.lastCommit', { date: formatDay(r.lastCommitDate, lang) })}${r.commitsInWindow > 0 ? ` · ${t('recent.inWindow', { count: r.commitsInWindow })}` : ''}</span
                  >
                </li>`,
            )}
          </ol>`
    }
  </div>`;
}

function projectCard(entry: CatalogEntry, config: PortfolioConfig, lang: Language, t: Translate): Markup {
  const { repo, category } = entry;
  // An approved editorial summary wins over the repository's own (unreviewed) description.
  const editorial = config.featured.find((f) => f.repository.toLowerCase() === repo.fullName.toLowerCase());
  const description = editorial ? editorial.summary[lang] : describe(repo, lang);
  const search = [repo.name, repo.language ?? '', ...repo.topics, description].join(' ').toLowerCase();
  return html`<li
    class="card project"
    data-search="${search}"
    data-language="${repo.language ?? ''}"
    data-category="${category}"
  >
    <h3><a href="${safeUrl(repo.htmlUrl) ?? '#projects'}">${repo.name} ${icons.external}</a></h3>
    ${description ? html`<p>${description}</p>` : ''}
    <p class="meta">
      ${repo.language ? html`<span class="chip">${repo.language}</span>` : ''}
      <span class="chip soft">${t(`category.${category}`)}</span>
      ${repo.archived ? html`<span class="chip soft">${t('projects.archived')}</span>` : ''}
      ${repo.fork ? html`<span class="chip soft">${t('projects.fork')}</span>` : ''}
      ${repo.pushedAt ? html`<span class="muted small">${t('projects.updated', { date: formatDay(repo.pushedAt.slice(0, 10), lang) })}</span>` : ''}
    </p>
  </li>`;
}

function projectsSection(config: PortfolioConfig, catalog: Catalog, lang: Language, t: Translate): Markup {
  const languagesInUse = [
    ...new Set(catalog.entries.map((e) => e.repo.language).filter((l): l is string => Boolean(l))),
  ].sort();
  const categoriesInUse = [...new Set(catalog.entries.map((e) => e.category))];
  const ordered = catalog.entries;
  const preview = ordered.slice(0, CATALOG_PREVIEW);
  const rest = ordered.slice(CATALOG_PREVIEW);
  return html`<section id="projects" class="section" aria-labelledby="projects-title">
    <div class="wrap">
      ${sectionHead('projects', t('projects.title'))}
      <form class="filters" data-filters hidden role="search">
        <label>${t('projects.search')}<input type="search" name="q" autocomplete="off" /></label>
        <label
          >${t('projects.language')}<select name="language">
            <option value="">${t('projects.all')}</option>
            ${languagesInUse.map((l) => html`<option>${l}</option>`)}
          </select></label
        >
        <label
          >${t('projects.category')}<select name="category">
            <option value="">${t('projects.all')}</option>
            ${categoriesInUse.map((c) => html`<option value="${c}">${t(`category.${c}`)}</option>`)}
          </select></label
        >
      </form>
      <p class="muted" aria-live="polite" data-count data-template="${t('projects.showing', { count: '{count}' })}">
        ${t('projects.showing', { count: catalog.entries.length })}
      </p>
      <ul class="projects">
        ${preview.map((entry) => projectCard(entry, config, lang, t))}
      </ul>
      ${
        rest.length
          ? html`<details class="more" data-more>
              <summary class="button ghost">${t('projects.showAll', { count: catalog.entries.length })}</summary>
              <ul class="projects">
                ${rest.map((entry) => projectCard(entry, config, lang, t))}
              </ul>
            </details>`
          : ''
      }
      <p class="muted" data-empty hidden>${t('projects.none')}</p>
      <p>
        <a class="text-link" href="https://github.com/${config.username}?tab=repositories"
          >${t('projects.moreOnGitHub')} ${icons.external}</a
        >
      </p>
    </div>
  </section>`;
}

function contactSection(config: PortfolioConfig, lang: Language, t: Translate): Markup {
  const { links } = config;
  return html`<section id="contact" class="section" aria-labelledby="contact-title">
    <div class="wrap">
      <div class="contact-card">
        <h2 id="contact-title">${t('contact.title')}</h2>
        <p>${t('contact.text')}</p>
        ${config.profile.availability ? html`<p class="availability"><span class="dot" aria-hidden="true"></span>${config.profile.availability[lang]}</p>` : ''}
        <p class="actions">
          ${links.linkedin ? html`<a class="button primary" href="${links.linkedin}">${icons.linkedin}${t('contact.linkedinCta')}</a>` : ''}
          ${links.email ? html`<a class="button primary" href="mailto:${links.email}">${icons.mail}${t('contact.emailCta')}</a>` : ''}
          <a class="button ghost" href="${links.github}">${icons.github}${t('contact.githubCta')}</a>
        </p>
      </div>
    </div>
  </section>`;
}
