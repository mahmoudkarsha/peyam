import { create } from 'zustand';

export type ThemePref = 'system' | 'light' | 'dark';

const KEY = 'messenger.theme';
const media = window.matchMedia('(prefers-color-scheme: dark)');

function readPref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'light' || v === 'dark' || v === 'system') return v;
  } catch {
    /* storage unavailable */
  }
  return 'system';
}

function resolve(pref: ThemePref): 'light' | 'dark' {
  return pref === 'system' ? (media.matches ? 'dark' : 'light') : pref;
}

function apply(resolved: 'light' | 'dark') {
  const root = document.documentElement;
  root.classList.toggle('dark', resolved === 'dark');
  root.style.colorScheme = resolved;
}

interface ThemeState {
  pref: ThemePref;
  resolved: 'light' | 'dark';
  setPref(pref: ThemePref): void;
}

/** Light/dark preference ("system" follows the OS). Applied as the `.dark` class on <html>. */
export const useTheme = create<ThemeState>((set) => {
  const pref = readPref();
  const resolved = resolve(pref);
  apply(resolved);
  media.addEventListener('change', () => {
    const { pref } = useTheme.getState();
    if (pref !== 'system') return;
    const next = resolve(pref);
    apply(next);
    set({ resolved: next });
  });
  return {
    pref,
    resolved,
    setPref(pref) {
      try {
        localStorage.setItem(KEY, pref);
      } catch {
        /* ignore */
      }
      const next = resolve(pref);
      apply(next);
      set({ pref, resolved: next });
    },
  };
});
