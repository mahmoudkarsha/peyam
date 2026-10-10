// Copies the web translations (single source of truth) into the Flutter app's assets.
//   node scripts/sync-mobile-locales.mjs
import { copyFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const src = 'apps/web/src/locales';
const dst = 'apps/mobile/assets/locales';
for (const f of readdirSync(src).filter((f) => f.endsWith('.json'))) {
  copyFileSync(join(src, f), join(dst, f));
  console.log(`synced ${f}`);
}
