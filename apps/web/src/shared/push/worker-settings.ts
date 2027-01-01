import type { Language } from "@newstarters/talk-ui/i18n/languages";

// The app writes it, the service worker reads it: a notification comes while no page is open.

/** Where it is kept, in the browser's cache storage. */
export const SETTINGS_CACHE = "push-settings";
/** The name of the entry in it. */
export const SETTINGS_ADDRESS = "/push-settings.json";

/** What the worker has to know. Nothing of it is personal. */
export interface WorkerSettings {
  language: Language;
  platformName: string;
  apiUrl: string;
}

/** Keeps it for the worker. */
export async function tellWorker(settings: WorkerSettings): Promise<void> {
  if (!("caches" in window)) return;
  const cache = await caches.open(SETTINGS_CACHE);
  await cache.put(SETTINGS_ADDRESS, new Response(JSON.stringify(settings)));
}
