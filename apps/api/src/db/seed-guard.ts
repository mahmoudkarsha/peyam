/** What the seed looks at before it connects to anything. */
export interface SeedSettings {
  readonly ENVIRONMENT: string;
  readonly DATABASE_URL: string;
  readonly MEMORY_CACHE_URL: string;
  readonly MEMORY_STORE_URL: string;
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
const ADDRESSES = [
  "DATABASE_URL",
  "MEMORY_CACHE_URL",
  "MEMORY_STORE_URL",
] as const;

/**
 * The seed makes accounts with a password that everybody can read, so it only runs on a developer's computer (DATA-SEED-02d).
 * `scripts/seed.sh` refuses other databases too, but the command can be started without it.
 *
 * @throws Error when this isn't a local environment, or an address isn't on this computer. It names the variable, never its value.
 */
export function requireThisComputer(settings: SeedSettings): void {
  if (settings.ENVIRONMENT !== "local")
    throw new Error("The seed only runs where ENVIRONMENT is local.");
  for (const name of ADDRESSES)
    if (!LOCAL_HOSTS.has(hostOf(settings[name])))
      throw new Error(
        `${name} isn't an address on this computer, so nothing was changed.`,
      );
}

function hostOf(address: string): string {
  return URL.canParse(address) ? new URL(address).hostname : "";
}
