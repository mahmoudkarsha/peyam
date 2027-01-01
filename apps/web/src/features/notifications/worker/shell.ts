// The app's own files, so that it opens without a connection. Only files that are the same for everybody are kept: never an
// answer of the API, and never anything of a person.

const PREFIX = "shell-";
const PAGE = "/index.html";

/** What the worker keeps. */
export interface Shell {
  /** Changes with every build, so that the files of the one before go. */
  version: string;
  /** The paths, all of this website. */
  files: readonly string[];
}

const nameOf = ({ version }: Shell) => `${PREFIX}${version}`;

/** Loads them all, past the browser's own cache. */
export async function keepShell(shell: Shell): Promise<void> {
  const cache = await caches.open(nameOf(shell));
  await cache.addAll(
    shell.files.map((file) => new Request(file, { cache: "reload" })),
  );
}

/** Deletes what builds before kept. */
export async function dropOldShells(shell: Shell): Promise<void> {
  for (const name of await caches.keys())
    if (name.startsWith(PREFIX) && name !== nameOf(shell))
      await caches.delete(name);
}

/** A page: always from the server, and the app's own page when there is no connection. It is never stored. */
async function page(shell: Shell, request: Request): Promise<Response> {
  try {
    return await fetch(request);
  } catch (error) {
    const cache = await caches.open(nameOf(shell));
    const kept = await cache.match(PAGE);
    if (kept) return kept;
    throw error;
  }
}

/** A file with a hash in its name never changes. The others are asked for first, and kept for without a connection. */
async function file(
  shell: Shell,
  request: Request,
  path: string,
): Promise<Response> {
  const cache = await caches.open(nameOf(shell));
  const kept = await cache.match(path);
  if (kept && path.startsWith("/assets/")) return kept;
  try {
    const answer = await fetch(request);
    if (answer.ok) await cache.put(path, answer.clone());
    return answer;
  } catch (error) {
    if (kept) return kept;
    throw error;
  }
}

/**
 * The answer of the worker to a request, or `undefined` for one that the browser handles alone: everything of another
 * website, such as the API and the files, and everything of this one that isn't a page or one of the app's own files.
 */
export function answerFor(
  shell: Shell,
  request: Request,
  origin: string,
): Promise<Response> | undefined {
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== origin) return undefined;
  if (request.mode === "navigate") return page(shell, request);
  return shell.files.includes(url.pathname)
    ? file(shell, request, url.pathname)
    : undefined;
}
