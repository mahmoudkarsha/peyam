/** The settings of this environment, from `/config.js` (DEP-GW-05). Every visitor can read them. */
export interface AppConfig {
  /** What the platform is called, in every text and title. */
  platformName: string;
  /** The address of `apps/api`. */
  apiUrl: string;
  /** `local`, `staging` or `production`. */
  environment: string;
  /** Where errors are reported (OBS-FE-01). Empty when nobody collects them. */
  glitchtipDsn?: string | undefined;
}

/** The settings of this environment. The app stops here when one is missing. */
export const appConfig: AppConfig = readConfig();

function readConfig(): AppConfig {
  const { __CONFIG__: config } = window as { __CONFIG__?: Partial<AppConfig> };
  if (!config?.apiUrl) throw new Error("/config.js has no apiUrl");
  if (!config.environment) throw new Error("/config.js has no environment");
  if (!config.platformName) throw new Error("/config.js has no platformName");
  const { platformName, apiUrl, environment, glitchtipDsn } = config;
  return { platformName, apiUrl, environment, glitchtipDsn };
}
