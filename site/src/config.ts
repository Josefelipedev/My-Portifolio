import { readFile } from 'node:fs/promises';
import { z } from 'zod';

export const LANGUAGES = ['en', 'pt-BR'] as const;
export type Language = (typeof LANGUAGES)[number];

const httpsUrl = z
  .string()
  .max(300)
  .url()
  .refine((value) => value.startsWith('https://'), { message: 'Only https:// links are allowed' });

const text = (max: number) => z.string().trim().min(1).max(max);

/** A text that must exist in every supported language. */
const localized = (max: number) =>
  z.object({ en: text(max), 'pt-BR': text(max) }).strict();

const repoFullName = z.string().regex(/^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/, 'Use owner/name');
const yearMonth = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use YYYY-MM');

export const CATEGORIES = ['authored', 'team', 'study', 'external'] as const;
export type Category = (typeof CATEGORIES)[number];

export const portfolioConfigSchema = z
  .object({
    /** Editor hint only; ignored by the generator. */
    $schema: z.string().max(200).optional(),
    schemaVersion: z.literal(1),
    username: z.string().regex(/^[A-Za-z0-9-]{1,39}$/),
    siteUrl: httpsUrl,
    defaultLanguage: z.enum(LANGUAGES),
    profile: z
      .object({
        name: text(80),
        /** Short role shown under the name (gradient line), e.g. "Full-Stack Developer". */
        role: localized(80),
        headline: localized(160),
        intro: localized(600),
        location: localized(80).optional(),
        /** Shown as a badge at the top only when set (e.g. open to roles, remote or on site). */
        availability: localized(120).optional(),
        githubSince: z.iso.date().optional(),
        developmentSince: yearMonth.optional(),
        yearsOfExperience: z.number().int().min(0).max(60).optional(),
        spokenLanguages: z
          .array(z.object({ name: localized(40), level: localized(40) }).strict())
          .max(6),
      })
      .strict(),
    catalog: z
      .object({
        mode: z.enum(['public-owned', 'allowlist']),
        includeForks: z.boolean(),
        includeArchived: z.boolean(),
        /** Repository names or numeric IDs that never appear (only already-public ones). */
        exclude: z.array(z.union([z.string().max(100), z.number().int().positive()])).max(200),
        /** Used only when mode is "allowlist". */
        allowlist: z.array(z.string().max(100)).max(200),
        /** Editorial category by repository name; it wins over inference. */
        categories: z.record(z.string().max(100), z.enum(CATEGORIES)),
      })
      .strict(),
    activity: z
      .object({
        windowDays: z.number().int().min(7).max(180),
        historyDays: z.number().int().min(0).max(366),
        showCalendar: z.boolean(),
        showLanguages: z.boolean(),
      })
      .strict(),
    featured: z
      .array(
        z
          .object({
            repository: repoFullName,
            title: text(80),
            role: localized(160),
            summary: localized(400),
            stack: z.array(text(40)).max(12),
            demoUrl: httpsUrl.optional(),
          })
          .strict(),
      )
      .max(6),
    experience: z
      .array(
        z
          .object({
            title: localized(100),
            organization: text(100),
            start: yearMonth,
            end: yearMonth.nullable(),
            summary: localized(400),
          })
          .strict(),
      )
      .max(12),
    education: z
      .array(
        z
          .object({
            title: localized(120),
            institution: text(120),
            start: yearMonth,
            end: yearMonth.nullable(),
          })
          .strict(),
      )
      .max(8),
    certifications: z
      .array(z.object({ name: text(100), issuer: text(80), date: yearMonth }).strict())
      .max(20),
    skills: z
      .array(z.object({ category: localized(60), items: z.array(text(40)).min(1).max(20) }).strict())
      .max(10),
    links: z
      .object({
        github: httpsUrl,
        linkedin: httpsUrl.optional(),
        email: z.string().email().max(120).optional(),
      })
      .strict(),
  })
  .strict();

export type PortfolioConfig = z.infer<typeof portfolioConfigSchema>;

export function parseConfig(raw: unknown): PortfolioConfig {
  const result = portfolioConfigSchema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    throw new Error(`content/portfolio.json is invalid:\n${issues}`);
  }
  if (result.data.experience.some((job) => job.end !== null && job.end < job.start)) {
    throw new Error('Experience cannot end before it starts.');
  }
  for (const featured of result.data.featured) {
    const owner = featured.repository.split('/')[0];
    if (owner?.toLowerCase() !== result.data.username.toLowerCase()) {
      throw new Error(`Featured repository ${featured.repository} is not owned by ${result.data.username}`);
    }
  }
  return result.data;
}

export async function loadConfig(path: string): Promise<PortfolioConfig> {
  return parseConfig(JSON.parse(await readFile(path, 'utf8')));
}
