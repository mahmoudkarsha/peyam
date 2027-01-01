const listeners = new Map<string, Set<() => void>>();
let isDark = false;

/** Makes the device prefer dark or light, and tells whoever listens. */
export function setDeviceDark(dark: boolean): void {
  isDark = dark;
  for (const set of listeners.values()) for (const listener of set) listener();
}

/** Makes the window as wide as given. */
export function setWindowWidth(width: number): void {
  window.innerWidth = width;
  for (const set of listeners.values()) for (const listener of set) listener();
}

/** A light device with a wide window, and a `matchMedia` that follows both: jsdom has none. */
export function resetDevice(): void {
  isDark = false;
  window.innerWidth = 1024;
  window.matchMedia = (query: string) => {
    const set = listeners.get(query) ?? new Set();
    listeners.set(query, set);
    const max = /max-width: (\d+)px/.exec(query)?.[1];
    return {
      media: query,
      get matches() {
        if (max !== undefined) return window.innerWidth <= Number(max);
        return query.includes("dark") && isDark;
      },
      addEventListener: (_type: string, listener: () => void) => {
        set.add(listener);
      },
      removeEventListener: (_type: string, listener: () => void) => {
        set.delete(listener);
      },
    } as unknown as MediaQueryList;
  };
}
