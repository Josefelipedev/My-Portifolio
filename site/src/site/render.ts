import type { Language, PortfolioConfig } from '../config.js';
import type { Catalog, CatalogEntry } from '../github/catalog.js';
import type { ActivityModel, Coverage } from '../github/metrics.js';
import { clip, html, safeUrl, type Markup } from './html.js';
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
const CATALOG_PREVIEW = 9;

export function renderPage({ config, catalog, activity, lang }: PageInput): string {
  const t = translator(lang);
  const root = lang === 'en' ? '' : '../';
  const canonical = new URL(LANGUAGE_PATHS[lang], ensureSlash(config.siteUrl)).toString();
  const title = `${config.profile.name} · ${config.profile.role[lang]}`;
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
<meta name="theme-color" content="#f6f7fb">
<link rel="icon" href="${root}assets/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${root}assets/site.css">
<script src="${root}assets/site.js" defer></script>
</head>
<body>
<div class="backdrop" aria-hidden="true"></div>
<a class="skip" href="#main">${t('nav.skip')}</a>
${header(config, lang, t, root)}
<main id="main">
${hero(config, lang, t)}
${featured(config, lang, t)}
${experienceSection(config, lang, t)}
${skillsSection(config, lang, t)}
${activitySection(activity, lang, t)}
${projectsSection(config, catalog, lang, t)}
${contactSection(config, lang, t)}
</main>
<footer class="footer">
<div class="wrap footer-inner">
<p>© ${new Date(activity.collectedAt).getUTCFullYear()} ${config.profile.name} · ${t('footer.updated', { date: formatCollected(activity.collectedAt, lang) })} ${t('footer.source')}</p>
<a href="#top">${t('footer.top')}</a>
</div>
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

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');
}

function header(config: PortfolioConfig, lang: Language, t: Translate, root: string): Markup {
  const other: Language = lang === 'en' ? 'pt-BR' : 'en';
  const otherHref = `${root}${LANGUAGE_PATHS[other]}` || './';
  return html`<header class="top">
<nav class="pill" aria-label="${t('nav.label')}">
<a class="brand" href="#top" aria-label="${config.profile.name}">${initials(config.profile.name)}</a>
<span class="divider" aria-hidden="true"></span>
<ul class="nav-links">
<li><a href="#work">${t('nav.work')}</a></li>
<li><a href="#experience">${t('nav.experience')}</a></li>
<li><a href="#skills">${t('nav.skills')}</a></li>
<li><a href="#activity">${t('nav.activity')}</a></li>
<li><a href="#projects">${t('nav.projects')}</a></li>
</ul>
<a class="nav-cta" href="#contact">${t('nav.contact')}</a>
<p class="lang" aria-label="${t('lang.switchLabel')}">
<span aria-current="true">${lang === 'en' ? 'EN' : 'PT'}</span>
<a href="${otherHref}" hreflang="${other}" lang="${other}" data-lang-switch>${other === 'en' ? 'EN' : 'PT'}</a>
</p>
</nav>
</header>`;
}

function socialLinks(config: PortfolioConfig, t: Translate): Markup {
  const { links } = config;
  return html`<ul class="socials">
<li><a class="round" href="${links.github}" aria-label="GitHub">${icons.github}</a></li>
${links.linkedin ? html`<li><a class="round" href="${links.linkedin}" aria-label="LinkedIn">${icons.linkedin}</a></li>` : ''}
${links.email ? html`<li><a class="round" href="mailto:${links.email}" aria-label="${t('contact.emailCta')}">${icons.mail}</a></li>` : ''}
</ul>`;
}

function hero(config: PortfolioConfig, lang: Language, t: Translate): Markup {
  const { profile } = config;
  const stack = config.skills[0]?.items ?? [];
  return html`<section id="top" class="hero">
<div class="wrap hero-inner">
${profile.availability ? html`<p class="availability"><span class="dot" aria-hidden="true"></span>${profile.availability[lang]}</p>` : ''}
<p class="eyebrow">${t('hero.greeting')}</p>
<h1 class="name">${profile.name}</h1>
<p class="role">${profile.role[lang]}</p>
<p class="lead">${profile.headline[lang]}</p>
<p class="intro">${profile.intro[lang]}</p>
<ul class="facts">
${profile.location ? html`<li>${icons.pin}<span><span class="visually-hidden">${t('hero.location')}: </span>${profile.location[lang]}</span></li>` : ''}
${profile.yearsOfExperience ? html`<li>${icons.briefcase}<span>${t('hero.years', { count: profile.yearsOfExperience })}</span></li>` : ''}
${
  profile.spokenLanguages.length
    ? html`<li>${icons.globe}<span><span class="visually-hidden">${t('hero.languages')}: </span>${profile.spokenLanguages
        .map((l) => `${l.name[lang]} (${l.level[lang]})`)
        .join(' · ')}</span></li>`
    : ''
}
</ul>
<p class="actions">
<a class="button primary" href="#work">${t('hero.viewWork')}</a>
<a class="button ghost" href="#contact">${t('hero.getInTouch')}</a>
</p>
${socialLinks(config, t)}
${stack.length ? html`<p class="stack"><span class="visually-hidden">${t('hero.stack')}: </span>${stack.map((s) => html`<span class="chip">${s}</span>`)}</p>` : ''}
<a class="scroll-hint" href="#work" aria-hidden="true" tabindex="-1">${icons.arrowDown}</a>
</div>
</section>`;
}

function sectionHead(id: string, title: string, intro?: string): Markup {
  return html`<header class="section-head">
<h2 id="${id}-title">${title}</h2>
${intro ? html`<p>${intro}</p>` : ''}
</header>`;
}

function featured(config: PortfolioConfig, lang: Language, t: Translate): Markup {
  if (config.featured.length === 0) return html``;
  return html`<section id="work" class="section" aria-labelledby="work-title">
<div class="wrap">
${sectionHead('work', t('work.title'), t('work.intro'))}
<div class="featured">
${config.featured.map((item) => {
  const demo = safeUrl(item.demoUrl);
  return html`<article class="card feature">
<h3>${item.title}</h3>
<p>${item.summary[lang]}</p>
<p class="role-line"><strong>${t('work.role')}:</strong> ${item.role[lang]}</p>
${item.stack.length ? html`<p class="chips" aria-label="${t('work.stack')}">${item.stack.map((s) => html`<span class="chip">${s}</span>`)}</p>` : ''}
<p class="card-links">
<a class="button small" href="https://github.com/${item.repository}">${icons.github}${t('work.code')}</a>
${demo ? html`<a class="button small primary" href="${demo}">${icons.external}${t('work.demo')}</a>` : ''}
</p>
</article>`;
})}
</div>
</div>
</section>`;
}

function period(start: string, end: string | null, lang: Language, ongoing: string): Markup {
  return html`<time datetime="${start}">${formatMonth(start, lang)}</time> – ${end ? html`<time datetime="${end}">${formatMonth(end, lang)}</time>` : ongoing}`;
}

function experienceSection(config: PortfolioConfig, lang: Language, t: Translate): Markup {
  if (config.experience.length === 0 && config.education.length === 0) return html``;
  return html`<section id="experience" class="section" aria-labelledby="experience-title">
<div class="wrap">
${sectionHead('experience', t('experience.title'))}
<div class="experience-grid">
<ol class="timeline">
${config.experience.map(
  (item) => html`<li class="card">
<p class="when">${period(item.start, item.end, lang, t('experience.present'))}</p>
<h3>${item.title[lang]} <span class="org">· ${item.organization}</span></h3>
<p>${item.summary[lang]}</p>
</li>`,
)}
</ol>
<aside class="side">
${
  config.education.length
    ? html`<div class="card">
<h3 class="with-icon">${icons.cap}${t('experience.educationTitle')}</h3>
<ul class="plain">
${config.education.map(
  (e) => html`<li><strong>${e.title[lang]}</strong><br><span class="muted">${e.institution} · ${period(e.start, e.end, lang, t('experience.inProgress'))}</span></li>`,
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
  (c) => html`<li><strong>${c.name}</strong><br><span class="muted">${c.issuer} · <time datetime="${c.date}">${formatMonth(c.date, lang)}</time></span></li>`,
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
  (group) => html`<div class="card">
<h3>${group.category[lang]}</h3>
<p class="chips">${group.items.map((s) => html`<span class="chip">${s}</span>`)}</p>
</div>`,
)}
</div>
</div>
</section>`;
}

function stat(label: string, value: number | null, lang: Language, t: Translate, note?: string): Markup {
  return html`<div class="stat"><dt>${label}</dt><dd><span class="value">${value === null ? t('activity.unavailable') : formatNumber(value, lang)}</span>${note ? html`<span class="note">${note}</span>` : ''}</dd></div>`;
}

function partial(status: Coverage, t: Translate): string | undefined {
  return status === 'partial' ? t('activity.partial') : undefined;
}

function activitySection(activity: ActivityModel, lang: Language, t: Translate): Markup {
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
<div class="card">${calendar(activity, lang, t)}</div>
<div class="card">
${languages(activity, lang, t)}
${recent(activity, lang, t)}
</div>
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
  const level = (count: number) => (count === 0 ? 0 : Math.min(4, Math.ceil((count / max) * 4)));
  const firstWeekday = new Date(`${history.start}T00:00:00Z`).getUTCDay();

  const weeks: { start: string; count: number }[] = [];
  days.forEach((d, i) => {
    const index = Math.floor((i + firstWeekday) / 7);
    weeks[index] ??= { start: d.day, count: 0 };
    weeks[index]!.count += d.count;
  });

  return html`<figure class="calendar">
<figcaption><h3>${t('activity.calendarTitle', { days: history.days })}</h3>
<p class="muted">${t('activity.calendarSummary', { commits: formatNumber(total, lang), activeDays: active, start: formatDay(history.start, lang), end: formatDay(history.end, lang) })}</p></figcaption>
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

function recent(activity: ActivityModel, lang: Language, t: Translate): Markup {
  return html`<div class="recent">
<h3>${t('recent.title')}</h3>
${
  activity.recent.length === 0
    ? html`<p class="muted">${t('recent.empty')}</p>`
    : html`<ol>
${activity.recent.map(
  (r) => html`<li><a href="${safeUrl(r.url) ?? '#projects'}">${r.name}</a><span class="muted small">${t('recent.lastCommit', { date: formatDay(r.lastCommitDate, lang) })}${r.commitsInWindow > 0 ? ` · ${t('recent.inWindow', { count: r.commitsInWindow })}` : ''}</span></li>`,
)}
</ol>`
}
</div>`;
}

function projectCard(entry: CatalogEntry, config: PortfolioConfig, lang: Language, t: Translate): Markup {
  const { repo, category } = entry;
  // An approved editorial summary wins over the repository's own (unreviewed) description.
  const editorial = config.featured.find((f) => f.repository.toLowerCase() === repo.fullName.toLowerCase());
  const description = editorial ? editorial.summary[lang] : repo.description ? clip(repo.description, 180) : '';
  const search = [repo.name, repo.language ?? '', ...repo.topics, description].join(' ').toLowerCase();
  return html`<li class="card project" data-search="${search}" data-language="${repo.language ?? ''}" data-category="${category}">
<h3><a href="${safeUrl(repo.htmlUrl) ?? '#projects'}">${repo.name}</a></h3>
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
  const languagesInUse = [...new Set(catalog.entries.map((e) => e.repo.language).filter((l): l is string => Boolean(l)))].sort();
  const categoriesInUse = [...new Set(catalog.entries.map((e) => e.category))];
  // Projects with a description come first: an empty card tells a recruiter nothing.
  const described = (entry: CatalogEntry) =>
    Boolean(entry.repo.description) ||
    config.featured.some((f) => f.repository.toLowerCase() === entry.repo.fullName.toLowerCase());
  const ordered = [...catalog.entries.filter(described), ...catalog.entries.filter((e) => !described(e))];
  const preview = ordered.slice(0, CATALOG_PREVIEW);
  const rest = ordered.slice(CATALOG_PREVIEW);
  return html`<section id="projects" class="section" aria-labelledby="projects-title">
<div class="wrap">
${sectionHead('projects', t('projects.title'))}
<form class="filters" data-filters hidden role="search">
<label>${t('projects.search')}<input type="search" name="q" autocomplete="off"></label>
<label>${t('projects.language')}<select name="language"><option value="">${t('projects.all')}</option>${languagesInUse.map((l) => html`<option>${l}</option>`)}</select></label>
<label>${t('projects.category')}<select name="category"><option value="">${t('projects.all')}</option>${categoriesInUse.map((c) => html`<option value="${c}">${t(`category.${c}`)}</option>`)}</select></label>
</form>
<p class="muted" aria-live="polite" data-count data-template="${t('projects.showing', { count: '{count}' })}">${t('projects.showing', { count: catalog.entries.length })}</p>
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
<p><a class="text-link" href="https://github.com/${config.username}?tab=repositories">${t('projects.moreOnGitHub')} ${icons.external}</a></p>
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
