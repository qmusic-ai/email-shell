// Writes test/golden/*.html, one per case in test/cases.mjs, rendered through
// dist/, and deletes any golden without a case. Run it for a style change, then
// review the HTML diff: every changed byte is a change in someone's inbox.
//
//   npm run golden:write
//
// (Until 1.2.0 a --from-reference mode rendered through the pre-package copies,
// which is how the 1.0.0 goldens were made. 1.2.0 is the first deliberate style
// change, so those copies and their tests are gone.)

import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { cases, goldenUrl } from '../test/cases.mjs';

const pkg = await import('../dist/index.js');

const dir = new URL('../test/golden/', import.meta.url);
mkdirSync(dir, { recursive: true });
for (const f of readdirSync(dir)) rmSync(new URL(f, dir));

for (const c of cases) {
  writeFileSync(goldenUrl(c.name), c.render(pkg));
}
console.log(`wrote ${cases.length} goldens from dist/`);
