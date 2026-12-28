// Writes seed/seed.sql. Run: npm run seed:build

import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSeedSql } from './seed-sql.mjs';

export { buildSeedSql };

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '..', 'seed', 'seed.sql');

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, buildSeedSql());
  writeFileSync(join(dirname(out), 'watchlist.sql'), buildSeedSql({ samples: false }));
  console.log(`Wrote ${out} and seed/watchlist.sql`);
}
