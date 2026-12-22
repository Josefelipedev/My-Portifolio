// Inspects the generated dist/ before publication: only allowed file types, and no
// private data, credentials, internal addresses or admin surfaces in any file.
import { createHash } from 'node:crypto';
import { readFile, readdir, stat } from 'node:fs/promises';
import { extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ALLOWED_EXTENSIONS = new Set(['.html', '.css', '.js', '.svg', '.txt', '.xml', '']);
const ALLOWED_DOTFILES = new Set(['.nojekyll']);
const MAX_TOTAL_BYTES = 1_000_000;

export const FORBIDDEN: { name: string; pattern: RegExp }[] = [
  { name: 'GitHub token', pattern: /\b(ghp|gho|ghu|ghs|ghr|github_pat)_[A-Za-z0-9_]{20,}/ },
  { name: 'private key', pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: 'generic secret assignment', pattern: /\b(api[_-]?key|secret|password|passwd|token)\s*[:=]\s*["'][^"']{8,}/i },
  { name: 'database URL', pattern: /\b(postgres(ql)?|mysql|mongodb(\+srv)?):\/\/[^\s"'<]+/i },
  { name: 'VPN or private address', pattern: /\b(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})\b/ },
  { name: 'internal host', pattern: /\b(?:localhost|127\.0\.0\.1|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3})\b|\.ts\.net\b/i },
  { name: 'legacy API host', pattern: /api-portfolio\.josefelipedev\.com/i },
  { name: 'admin route', pattern: /["'(]\/(admin|api)\//i },
  { name: 'phone number', pattern: /\+\d{2,3}[\s-]?\d{2,4}[\s-]?\d{3,4}[\s-]?\d{3,4}/ },
];

export async function checkDist(dir: string, allowedEmails: string[] = []): Promise<string[]> {
  const problems: string[] = [];
  let total = 0;
  async function walk(current: string) {
    for (const name of await readdir(current)) {
      const path = join(current, name);
      const rel = relative(dir, path);
      if ((await stat(path)).isDirectory()) {
        await walk(path);
        continue;
      }
      if (rel === 'assets/inter.woff2') {
        const font = await readFile(path);
        total += font.length;
        if (createHash('sha256').update(font).digest('hex') !== '3100e775e8616cd2611beecfa23a4263d7037586789b43f035236a2e6fbd4c62')
          problems.push('Unexpected font file');
        continue;
      }
      const ext = extname(name);
      if (name.startsWith('.') ? !ALLOWED_DOTFILES.has(name) : !ALLOWED_EXTENSIONS.has(ext) || ext === '') {
        problems.push(`${rel}: file type not allowed`);
        continue;
      }
      if (name.endsWith('.map')) problems.push(`${rel}: source maps are not published`);
      const content = await readFile(path, 'utf8');
      total += Buffer.byteLength(content);
      for (const rule of FORBIDDEN) {
        if (rule.pattern.test(content)) problems.push(`${rel}: contains ${rule.name}`);
      }
      for (const email of content.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) ?? []) {
        if (!allowedEmails.includes(email.toLowerCase())) problems.push(`${rel}: unapproved email address`);
      }
    }
  }
  await walk(dir);
  if (total > MAX_TOTAL_BYTES) problems.push(`dist is ${total} bytes, above the ${MAX_TOTAL_BYTES} byte budget`);
  return [...new Set(problems)];
}

async function main() {
  const siteDir = resolve(fileURLToPath(import.meta.url), '../..');
  const config = JSON.parse(await readFile(join(siteDir, 'content/portfolio.json'), 'utf8'));
  const allowed = config.links?.email ? [String(config.links.email).toLowerCase()] : [];
  const problems = await checkDist(resolve(process.env.SITE_OUT ?? join(siteDir, 'dist')), allowed);
  if (problems.length) {
    console.error(`dist check failed:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    process.exit(1);
  }
  console.log('dist check passed');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
