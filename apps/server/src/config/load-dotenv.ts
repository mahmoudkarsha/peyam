import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

/** Loads the first `.env` found in cwd or the repo root (dev convenience; prod uses real env). */
export function loadDotenv(): void {
  for (const candidate of [resolve(process.cwd(), '.env'), resolve(process.cwd(), '../../.env')]) {
    if (existsSync(candidate)) {
      process.loadEnvFile(candidate);
      return;
    }
  }
}
