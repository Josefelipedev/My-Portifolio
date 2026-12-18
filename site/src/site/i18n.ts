import en from './i18n/en.json' with { type: 'json' };
import ptBR from './i18n/pt-BR.json' with { type: 'json' };
import type { Language } from '../config.js';

export type MessageKey = keyof typeof en;

const catalogs: Record<Language, Record<MessageKey, string>> = { en, 'pt-BR': ptBR };

export type Translate = (key: MessageKey, values?: Record<string, string | number>) => string;

export function translator(lang: Language): Translate {
  const messages = catalogs[lang];
  return (key, values = {}) =>
    messages[key].replace(/\{(\w+)\}/g, (match, name: string) => (name in values ? String(values[name]) : match));
}

/** Formats a YYYY-MM-DD (UTC) day for display without shifting it across time zones. */
export function formatDay(day: string, lang: Language): string {
  return new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${day}T00:00:00Z`),
  );
}

export function formatMonth(yearMonth: string, lang: Language): string {
  return new Intl.DateTimeFormat(lang, { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${yearMonth}-01T00:00:00Z`),
  );
}

/** Collection time shown in Lisbon time with the zone named, as the plan asks. */
export function formatCollected(iso: string, lang: Language): string {
  return new Intl.DateTimeFormat(lang, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Lisbon',
    timeZoneName: 'short',
  }).format(new Date(iso));
}

export function formatNumber(value: number, lang: Language): string {
  return new Intl.NumberFormat(lang).format(value);
}
