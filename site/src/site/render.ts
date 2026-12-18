import type { Language, PortfolioConfig } from '../config.js';
import type { Catalog, CatalogEntry } from '../github/catalog.js';
import type { ActivityModel, Coverage } from '../github/metrics.js';
import { clip, html, safeUrl, type Markup } from './html.js';
import { formatCollected, formatDay, formatMonth, formatNumber, translator, type Translate } from './i18n.js';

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
  const title = `${config.profile.name} · ${t('meta.titleSuffix')}`;
  const description = config.profile.headline[lang];

  const page = html`<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; script-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>${title}</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${canonical}">
${languageAlternates(config)}
<meta property="og:type" content="profile">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${canonical}">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="${root}assets/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${root}assets/site.css">
<script src="${root}assets/site.js" defer></script>
</head>
<body>
<a class="skip" href="#main">${t('nav.skip')}</a>
${header(config, lang, t, root)}
<main id="main">
${hero(config, lang, t)}
${featured(config, lang, t)}
${activitySection(activity, lang, t)}
${recentSection(activity, lang, t)}
${projectsSection(config, catalog, lang, t)}
${experienceSection(config, lang, t)}
${contactSection(config, lang, t)}
</main>
<footer class="wrap footer">
<p>${t('footer.updated', { date: formatCollected(activity.collectedAt, lang) })} ${t('footer.source')}</p>
</footer>
</body>
</html>
`;
  return page.value;
}

function ensureSlash(url: string): string {
  return url.endsWith('/') ? url : `${url}/`;
}

function languageAlternates(config: PortfolioConfig): Markup {
  const base = ensureSlash(config.siteUrl);
  return html`${(Object.keys(LANGUAGE_PATHS) as Language[]).map(
    (lang) => html`<link rel="alternate" hreflang="${lang}" href="${new URL(LANGUAGE_PATHS[lang], base).toString()}">\n`,
  )}<link rel="alternate" hreflang="x-default" href="${base}">`;
}

function header(config: PortfolioConfig, lang: Language, t: Translate, root: string): Markup {
  const other: Language = lang === 'en' ? 'pt-BR' : 'en';
  const otherHref = `${root}${LANGUAGE_PATHS[other]}` || './';
  return html`<header class="top">
<div class="wrap top-inner">
<a class="brand" href="#top">${config.profile.name}</a>
<nav aria-label="${t('nav.label')}">
<a href="#work">${t('nav.work')}</a>
<a href="#activity">${t('nav.activity')}</a>
<a href="#projects">${t('nav.projects')}</a>
<a href="#experience">${t('nav.experience')}</a>
<a href="#contact">${t('nav.contact')}</a>
</nav>
<p class="lang" aria-label="${t('lang.switchLabel')}">
<span aria-current="true">${lang === 'en' ? 'EN' : 'PT-BR'}</span>
<a href="${otherHref}" hreflang="${other}" lang="${other}" data-lang-switch>${other === 'en' ? 'EN' : 'PT-BR'}</a>
</p>
</div>
</header>`;
}

function hero(config: PortfolioConfig, lang: Language, t: Translate): Markup {
  const { profile, links } = config;
  return html`<section id="top" class="wrap hero">
<h1>${profile.name}</h1>
<p class="headline">${profile.headline[lang]}</p>
<p class="intro">${profile.intro[lang]}</p>
${profile.location ? html`<p class="muted">${profile.location[lang]}</p>` : ''}
<p class="actions">
<a class="button primary" href="#work">${t('hero.viewWork')}</a>
<a class="button" href="${links.github}">${t('hero.github')}</a>
<a class="button" href="#contact">${t('hero.contact')}</a>
</p>
</section>`;
}

function featured(config: PortfolioConfig, lang: Language, t: Translate): Markup {
  if (config.featured.length === 0) return html``;
  return html`<section id="work" class="wrap" aria-labelledby="work-title">
<h2 id="work-title">${t('work.title')}</h2>
<div class="featured">
${config.featured.map((item) => {
  const demo = safeUrl(item.demoUrl);
  return html`<article class="card feature">
<h3>${item.title}</h3>
<p>${item.summary[lang]}</p>
<p><strong>${t('work.role')}:</strong> ${item.role[lang]}</p>
${item.stack.length ? html`<p class="tags" aria-label="${t('work.stack')}">${item.stack.map((s) => html`<span>${s}</span>`)}</p>` : ''}
<p class="links"><a href="https://github.com/${item.repository}">${t('work.code')}</a>${demo ? html` · <a href="${demo}">${t('work.demo')}</a>` : ''}</p>
</article>`;
})}
</div>
</section>`;
}

function stat(label: string, value: number | null, lang: Language, t: Translate, note?: string): Markup {
  return html`<div class="stat"><dt>${label}</dt><dd><span class="value">${value === null ? t('activity.unavailable') : formatNumber(value, lang)}</span>${note ? html`<span class="note">${note}</span>` : ''}</dd></div>`;
}

function delta(current: number | null, previous: number | null, days: number, lang: Language, t: Translate): string | undefined {
  if (current === null || previous === null) return undefined;
  const diff = current - previous;
  const sign = diff > 0 ? '+' : diff < 0 ? '−' : '±';
  return t('activity.vsPrevious', { delta: `${sign}${formatNumber(Math.abs(diff), lang)}`, days });
}

function partial(status: Coverage, t: Translate): string | undefined {
  return status === 'partial' ? t('activity.partial') : undefined;
}

function activitySection(activity: ActivityModel, lang: Language, t: Translate): Markup {
  const { commits, pullRequests, window } = activity;
  return html`<section id="activity" class="wrap" aria-labelledby="activity-title">
<h2 id="activity-title">${t('activity.title')}</h2>
<p class="muted">${t('activity.period', { days: window.days, start: formatDay(window.start, lang), end: formatDay(window.end, lang) })} ${t('activity.collected', { date: formatCollected(activity.collectedAt, lang) })}</p>
<dl class="stats">
${stat(t('activity.commits'), commits.current, lang, t, delta(commits.current, commits.previous, window.days, lang, t))}
${stat(t('activity.activeDays'), commits.activeDays, lang, t)}
${stat(t('activity.activeProjects'), commits.activeProjects, lang, t)}
${stat(t('activity.prsOpened'), pullRequests.opened, lang, t, partial(pullRequests.status, t))}
${stat(t('activity.prsMerged'), pullRequests.merged, lang, t, partial(pullRequests.status, t))}
${stat(t('activity.catalog'), activity.catalogCount, lang, t)}
</dl>
${commits.status !== 'complete' ? html`<p class="notice">${t('activity.unavailableNote')}</p>` : ''}
${calendar(activity, lang, t)}
${languages(activity, lang, t)}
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
  const level = (count: number) => (count === 0 ? 0 : Math.min(4, Math.ceil((count / max) * 4)));
  const firstWeekday = new Date(`${history.start}T00:00:00Z`).getUTCDay();

  const weeks: { start: string; count: number }[] = [];
  days.forEach((d, i) => {
    const index = Math.floor((i + firstWeekday) / 7);
    weeks[index] ??= { start: d.day, count: 0 };
    weeks[index]!.count += d.count;
  });

  return html`<figure class="calendar">
<figcaption><strong>${t('activity.calendarTitle', { days: history.days })}</strong><br>
${t('activity.calendarSummary', { commits: formatNumber(total, lang), activeDays: active, start: formatDay(history.start, lang), end: formatDay(history.end, lang) })}</figcaption>
<div class="grid" aria-hidden="true">
${Array.from({ length: firstWeekday }, () => html`<span class="pad"></span>`)}${days.map((d) => html`<span class="l${level(d.count)}" title="${formatDay(d.day, lang)}: ${d.count}"></span>`)}
</div>
<details>
<summary>${t('activity.weeklyTable')}</summary>
<table>
<thead><tr><th scope="col">${t('activity.weekOf')}</th><th scope="col">${t('activity.commitsColumn')}</th></tr></thead>
<tbody>
${weeks.map((w) => html`<tr><td>${formatDay(w.start, lang)}</td><td>${w.count}</td></tr>`)}
</tbody>
</table>
</details>
</figure>`;
}

function languages(activity: ActivityModel, lang: Language, t: Translate): Markup {
  const { shares, status } = activity.languages;
  if (status === 'unavailable' || shares.length === 0) return html``;
  const percent = (share: number) => `${(share * 100).toFixed(1)}%`;
  return html`<div class="languages">
<h3>${t('activity.languagesTitle')}${status === 'partial' ? html` <small>(${t('activity.partial')})</small>` : ''}</h3>
<ul>
${shares.map(
  (s) => html`<li><span class="lang-name">${s.name === 'Other' ? t('activity.other') : s.name}</span><span class="bar" aria-hidden="true"><span data-width="${percent(s.share)}"></span></span><span class="lang-share">${new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 1 }).format(s.share)}</span></li>`,
)}
</ul>
<p class="muted small">${t('activity.languagesNote')}</p>
</div>`;
}

function recentSection(activity: ActivityModel, lang: Language, t: Translate): Markup {
  return html`<section id="recent" class="wrap" aria-labelledby="recent-title">
<h2 id="recent-title">${t('recent.title')}</h2>
${
  activity.recent.length === 0
    ? html`<p class="muted">${t('recent.empty')}</p>`
    : html`<ol class="recent">
${activity.recent.map(
  (r) => html`<li><a href="${safeUrl(r.url) ?? '#projects'}">${r.name}</a> <span class="muted">${t('recent.lastCommit', { date: formatDay(r.lastCommitDate, lang) })}${r.commitsInWindow > 0 ? ` · ${t('recent.inWindow', { count: r.commitsInWindow })}` : ''}</span></li>`,
)}
</ol>`
}
</section>`;
}

function projectCard(entry: CatalogEntry, config: PortfolioConfig, lang: Language, t: Translate): Markup {
  const { repo, category } = entry;
  // An approved editorial summary wins over the repository's own (unreviewed) description.
  const editorial = config.featured.find((f) => f.repository.toLowerCase() === repo.fullName.toLowerCase());
  const description = editorial ? editorial.summary[lang] : repo.description ? clip(repo.description, 220) : '';
  const search = [repo.name, repo.language ?? '', ...repo.topics].join(' ').toLowerCase();
  return html`<li class="card project" data-search="${search}" data-language="${repo.language ?? ''}" data-category="${category}">
<h3><a href="${safeUrl(repo.htmlUrl) ?? '#projects'}">${repo.name}</a></h3>
<p class="${description ? '' : 'muted'}">${description || t('projects.noDescription')}</p>
<p class="meta">
${repo.language ? html`<span>${repo.language}</span>` : ''}
<span>${t(`category.${category}`)}</span>
${repo.archived ? html`<span>${t('projects.archived')}</span>` : ''}
${repo.fork ? html`<span>${t('projects.fork')}</span>` : ''}
${repo.pushedAt ? html`<span>${t('projects.updated', { date: formatDay(repo.pushedAt.slice(0, 10), lang) })}</span>` : ''}
</p>
</li>`;
}

function projectsSection(config: PortfolioConfig, catalog: Catalog, lang: Language, t: Translate): Markup {
  const languagesInUse = [...new Set(catalog.entries.map((e) => e.repo.language).filter((l): l is string => Boolean(l)))].sort();
  const categoriesInUse = [...new Set(catalog.entries.map((e) => e.category))];
  return html`<section id="projects" class="wrap" aria-labelledby="projects-title">
<h2 id="projects-title">${t('projects.title')}</h2>
<form class="filters" data-filters hidden role="search">
<label>${t('projects.search')}<input type="search" name="q" autocomplete="off"></label>
<label>${t('projects.language')}<select name="language"><option value="">${t('projects.all')}</option>${languagesInUse.map((l) => html`<option>${l}</option>`)}</select></label>
<label>${t('projects.category')}<select name="category"><option value="">${t('projects.all')}</option>${categoriesInUse.map((c) => html`<option value="${c}">${t(`category.${c}`)}</option>`)}</select></label>
</form>
<p class="muted" aria-live="polite" data-count data-template="${t('projects.showing', { count: '{count}' })}">${t('projects.showing', { count: catalog.entries.length })}</p>
<ul class="projects">
${catalog.entries.map((entry) => projectCard(entry, config, lang, t))}
</ul>
<p class="muted" data-empty hidden>${t('projects.none')}</p>
<p><a href="https://github.com/${config.username}?tab=repositories">${t('projects.moreOnGitHub')}</a></p>
</section>`;
}

function experienceSection(config: PortfolioConfig, lang: Language, t: Translate): Markup {
  if (config.experience.length === 0 && config.skills.length === 0) return html``;
  return html`<section id="experience" class="wrap" aria-labelledby="experience-title">
<h2 id="experience-title">${t('experience.title')}</h2>
<ol class="timeline">
${config.experience.map(
  (item) => html`<li>
<h3>${item.title[lang]} · ${item.organization}</h3>
<p class="muted"><time datetime="${item.start}">${formatMonth(item.start, lang)}</time> – ${item.end ? html`<time datetime="${item.end}">${formatMonth(item.end, lang)}</time>` : t('experience.present')}</p>
<p>${item.summary[lang]}</p>
</li>`,
)}
</ol>
${
  config.skills.length
    ? html`<h2>${t('skills.title')}</h2>
<dl class="skills">
${config.skills.map((group) => html`<div><dt>${group.category[lang]}</dt><dd>${group.items.join(' · ')}</dd></div>`)}
</dl>`
    : ''
}
</section>`;
}

function contactSection(config: PortfolioConfig, lang: Language, t: Translate): Markup {
  const { links } = config;
  return html`<section id="contact" class="wrap" aria-labelledby="contact-title">
<h2 id="contact-title">${t('contact.title')}</h2>
<p>${t('contact.text')}</p>
<ul class="contact">
<li><a href="${links.github}">GitHub</a></li>
${links.linkedin ? html`<li><a href="${links.linkedin}">LinkedIn</a></li>` : ''}
${links.email ? html`<li><a href="mailto:${links.email}">${t('contact.email')}: ${links.email}</a></li>` : ''}
</ul>
</section>`;
}
