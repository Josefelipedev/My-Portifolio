// Writes content/portfolio.schema.json from the zod schema, so editors get validation and hints.
import { writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { portfolioConfigSchema } from '../src/config.js';

const siteDir = resolve(fileURLToPath(import.meta.url), '../..');
const schema = z.toJSONSchema(portfolioConfigSchema, { target: 'draft-2020-12' });
await writeFile(join(siteDir, 'content/portfolio.schema.json'), `${JSON.stringify(schema, null, 2)}\n`);
console.log('wrote content/portfolio.schema.json');
