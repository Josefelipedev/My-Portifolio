import { previewArt, stackArt } from './illustrations.js';
import { projectInfo } from './summaries.js';
import type { Language, PortfolioConfig } from '../config.js';
import type { Catalog, CatalogEntry } from '../github/catalog.js';
import type { ActivityModel } from '../github/metrics.js';
import { html, safeUrl, type Markup } from './html.js';
import { formatDay, formatMonth, formatNumber, translator, type Translate } from './i18n.js';
import { icons } from './icons.js';

export interface PageInput {
  config: PortfolioConfig;
  catalog: Catalog;
  activity: ActivityModel;
  lang: Language;
}

/** Path of each language's page, relative to the site root. */
export const LANGUAGE_PATHS: Record<Language, string> = { en: '', 'pt-BR': 'pt-BR/' };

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
          ${hero(config, lang, t, activity)} ${experienceSection(config, lang, t)}
          ${projectsSection(config, catalog, lang, t)} ${activitySection(activity, lang, t, config)}
          ${contactSection(config, t)}
        </main>
        <footer class="footer">
          <div class="wrap footer-inner">
            <p>© ${new Date(activity.collectedAt).getUTCFullYear()} ${config.profile.name}</p>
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
        <a href="#experience">${t('nav.experience')}</a>
        ${config.skills.length ? html`<a href="#skills">${t('nav.skills')}</a>` : ''}
        <a href="#work">${t('nav.work')}</a>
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
                  aria-label="${label} · ${alt === 'en' ? 'English' : 'Português'}"
                  href="${alt === 'en' ? '../' : 'pt-BR/'}"
                  >${label}</a
                >`;
          })}
        </div>
        <a class="button compact" href="#contact">${t('nav.contact')} ${icons.arrowDown}</a>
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
    .join(en ? ' ' : ' e ');
}

function hero(config: PortfolioConfig, lang: Language, t: Translate, activity: ActivityModel) {
  const p = config.profile;
  const { commits, window } = activity;
  const since = p.githubSince ?? p.developmentSince;
  const sinceLabel = t('overview.journey');
  const badge = p.availability?.[lang];
  const metrics = [
    ...(since ? [[careerLength(since, activity.collectedAt, lang), sinceLabel]] : []),
    [formatNumber(activity.catalogCount, lang), t('overview.projects')],
  ];
  if (commits.current !== null && commits.activeProjects !== null) {
    const projects = commits.activeProjects;
    const label =
      projects === 0
        ? t('overview.period', { days: window.days })
        : t(projects === 1 ? 'overview.one' : 'overview.many', { count: projects, days: window.days });
    metrics.push([`${formatNumber(commits.current, lang)} ${commits.current === 1 ? 'commit' : 'commits'}`, label]);
  }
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
      <div class="hero-visual">${stackArt(lang)}</div>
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

function featured(config: PortfolioConfig, lang: Language, t: Translate): Markup {
  if (!config.featured.length) return html``;
  return html`<div class="featured">
    ${config.featured.map(
      (f) =>
        html`<article class="feature">
          <div class="art">${previewArt(f.repository)}</div>
          <div class="feature-body">
            <p class="caption">${f.role[lang]}</p>
            <h3>${f.title}</h3>
            <p class="summary">${f.summary[lang]}</p>
            <p class="chips">${f.stack.map((name) => html`<span>${name}</span>`)}</p>
            <div class="feature-links">
              <a class="text-link" href="https://github.com/${f.repository}" aria-label="${t('work.code')} · ${f.title}"
                >${t('work.code')} ${icons.external}</a
              >
              ${f.demoUrl ? html`<a class="text-link" href="${f.demoUrl}" aria-label="${t('work.demo')} · ${f.title}">${t('work.demo')} ${icons.external}</a>` : ''}
            </div>
          </div>
        </article>`,
    )}
  </div>`;
}

function period(start: string, end: string | null, lang: Language, ongoing: string): Markup {
  return html`<time datetime="${start}">${formatMonth(start, lang)}</time> –
    ${end ? html`<time datetime="${end}">${formatMonth(end, lang)}</time>` : ongoing}`;
}

function experienceSection(config: PortfolioConfig, lang: Language, t: Translate): Markup {
  // Preserve the configured order of employers and roles, even when jobs overlap.
  const employers = new Map<string, PortfolioConfig['experience']>();
  for (const role of config.experience) {
    const roles = employers.get(role.organization) ?? [];
    roles.push(role);
    employers.set(role.organization, roles);
  }
  return html`<section id="experience" class="section" aria-labelledby="experience-title">
    <div class="wrap">
      <div class="section-head"><h2 id="experience-title">${t('experience.title')}</h2></div>
      <div class="experience-grid">
        <ol class="timeline">
          ${Array.from(employers, ([organization, roles]) => {
            const latest = roles[0]!;
            const previous = roles.slice(1);
            return html`<li class="job">
              <p class="when">${period(latest.start, latest.end, lang, t('experience.present'))}</p>
              <h3>${organization}</h3>
              <p class="job-role">${latest.title[lang]}</p>
              <p>${latest.summary[lang]}</p>
              ${
                previous.length
                  ? html`<details class="earlier">
                      <summary>
                        ${t(previous.length === 1 ? 'earlier.one' : 'earlier.many', { count: previous.length })}
                      </summary>
                      <ol class="prior-roles">
                        ${previous.map(
                          (role) =>
                            html`<li class="job">
                              <p class="when">${period(role.start, role.end, lang, t('experience.present'))}</p>
                              <h4 class="job-role">${role.title[lang]}</h4>
                              <p>${role.summary[lang]}</p>
                            </li>`,
                        )}
                      </ol>
                    </details>`
                  : ''
              }
            </li>`;
          })}
        </ol>
        <aside class="side">
          ${
            config.skills.length
              ? html`<div class="card" id="skills">
                  <h3 class="with-icon">${icons.briefcase}${t('skills.title')}</h3>
                  <dl class="skill-groups">
                    ${config.skills.map(
                      (group) =>
                        html`<div>
                          <dt>${group.category[lang]}</dt>
                          <dd>${group.items.join(', ')}</dd>
                        </div>`,
                    )}
                  </dl>
                </div>`
              : ''
          }
          ${
            config.profile.spokenLanguages.length
              ? html`<div class="card">
                  <h3 class="with-icon">${icons.globe}${t('hero.languages')}</h3>
                  <ul class="plain">
                    ${config.profile.spokenLanguages.map((l) => html`<li><strong>${l.name[lang]}</strong> · ${l.level[lang]}</li>`)}
                  </ul>
                </div>`
              : ''
          }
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
              ? html`<details class="card training">
                  <summary>${t('experience.certificationsTitle')} (${config.certifications.length})</summary>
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
                </details>`
              : ''
          }
        </aside>
      </div>
    </div>
  </section>`;
}

function activitySection(activity: ActivityModel, lang: Language, t: Translate, config: PortfolioConfig): Markup {
  return html`<section id="activity" class="section" aria-labelledby="activity-title">
    <div class="wrap">
      <div class="split-title">
        <div>
          <h2 id="activity-title">${t('activity.title')}</h2>
          <p class="muted">${t('activity.period', { end: formatDay(activity.window.end, lang) })}</p>
        </div>
        <a class="text-link" href="${config.links.github}">${t('contact.githubCta')} ${icons.external}</a>
      </div>
      ${
        activity.commits.status !== 'complete' ||
        (activity.languages.status === 'unavailable' && config.activity.showLanguages)
          ? html`<p class="notice">${t('activity.unavailableNote')}</p>`
          : ''
      }
      <div class="activity-grid">
        ${config.activity.showCalendar ? calendar(activity, lang, t) : ''}
        ${config.activity.showLanguages ? languages(activity, lang, t) : ''}
      </div>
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
      <p class="muted">${t('activity.calendarSummary', { commits: formatNumber(total, lang), activeDays: active })}</p>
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

function projectCard(entry: CatalogEntry, lang: Language, t: Translate): Markup {
  const { repo, category } = entry;
  const { title, description } = projectInfo(repo, lang);
  const search = [repo.name, title, repo.language, ...repo.topics, description].join(' ');
  return html`<li
    class="card project"
    data-search="${search}"
    data-language="${repo.language ?? ''}"
    data-category="${category}"
  >
    <h3><a href="${safeUrl(repo.htmlUrl) ?? '#projects'}">${title} ${icons.external}</a></h3>
    ${description ? html`<p>${description}</p>` : ''}
    <p class="meta">
      ${repo.language ? html`<span class="chip">${repo.language}</span>` : ''}
      <span class="chip soft">${t(`category.${category}`)}</span>
      ${repo.archived ? html`<span class="chip soft">${t('projects.archived')}</span>` : ''}
      ${repo.fork ? html`<span class="chip soft">${t('projects.fork')}</span>` : ''}
    </p>
  </li>`;
}

function projectsSection(config: PortfolioConfig, catalog: Catalog, lang: Language, t: Translate): Markup {
  const selected = new Set(config.featured.map((f) => f.repository.toLowerCase()));
  const others = catalog.entries.filter(({ repo }) => !selected.has(repo.fullName.toLowerCase()));
  const languagesInUse = [...new Set(others.map((e) => e.repo.language).filter((l): l is string => Boolean(l)))].sort();
  const categoriesInUse = [...new Set(others.map((e) => e.category))];
  const list = html` <form class="filters" data-filters hidden role="search">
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
    <p
      class="muted"
      role="status"
      data-count
      data-single="${t('projects.single')}"
      data-none="${t('projects.none')}"
      data-template="${t('projects.showing')}"
    ></p>
    <ul class="projects">
      ${others.map((entry) => projectCard(entry, lang, t))}
    </ul>`;

  return html`<section class="section wrap" id="work" aria-labelledby="work-title">
    <div class="section-head">
      <h2 id="work-title">${t(selected.size ? 'work.title' : 'projects.title')}</h2>
    </div>
    ${featured(config, lang, t)}
    ${
      !selected.size
        ? html`<div id="projects">${list}</div>`
        : others.length
          ? html`<details id="projects" class="catalog">
              <summary>${t('projects.other', { count: others.length })}</summary>
              ${list}
            </details>`
          : ''
    }
  </section>`;
}

function contactSection(config: PortfolioConfig, t: Translate): Markup {
  const { links } = config;
  return html`<section id="contact" class="section" aria-labelledby="contact-title">
    <div class="wrap">
      <div class="contact-card">
        <h2 id="contact-title">${t('contact.title')}</h2>
        <p>${t('contact.text')}</p>
        <p class="actions">
          ${links.linkedin ? html`<a class="button primary" href="${links.linkedin}">${icons.linkedin}${t('contact.linkedinCta')}</a>` : ''}
          ${links.email ? html`<a class="button primary" href="mailto:${links.email}">${icons.mail}${t('contact.emailCta')}</a>` : ''}
        </p>
      </div>
    </div>
  </section>`;
}
