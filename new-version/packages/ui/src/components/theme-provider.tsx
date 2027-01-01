import * as React from "react";

/** The theme the user picked; `system` follows the device. */
export type Theme = "light" | "dark" | "system";

/** What {@link useTheme} returns. */
export interface ThemeState {
  theme: Theme;
  /** The theme that is on screen: `system` worked out. */
  resolvedTheme: "light" | "dark";
  setTheme: (theme: Theme) => void;
}

/** The key in `localStorage`, also read by the app's `public/theme.js` before the page is drawn (UI-06). */
const STORAGE_KEY = "theme";
const DARK_DEVICE = "(prefers-color-scheme: dark)";

const ThemeContext = React.createContext<ThemeState>({
  theme: "system",
  resolvedTheme: "light",
  setTheme: () => undefined,
});

function readStored(): Theme {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === "light" || stored === "dark" ? stored : "system";
  } catch {
    // The browser blocks storage: follow the device.
    return "system";
  }
}

function store(theme: Theme): void {
  try {
    if (theme === "system") localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // The browser blocks storage: the choice lasts until the page is closed.
  }
}

function subscribeToDevice(onChange: () => void): () => void {
  const media = window.matchMedia(DARK_DEVICE);
  media.addEventListener("change", onChange);
  return () => {
    media.removeEventListener("change", onChange);
  };
}

/** Sets the class `dark` on `<html>` for the chosen theme, and saves the choice. */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = React.useState(readStored);
  const isDarkDevice = React.useSyncExternalStore(
    subscribeToDevice,
    () => window.matchMedia(DARK_DEVICE).matches,
  );
  const deviceTheme = isDarkDevice ? "dark" : "light";
  const resolvedTheme = theme === "system" ? deviceTheme : theme;

  React.useEffect(() => {
    document.documentElement.classList.toggle("dark", resolvedTheme === "dark");
  }, [resolvedTheme]);

  const value = React.useMemo<ThemeState>(
    () => ({
      theme,
      resolvedTheme,
      setTheme: (next) => {
        setThemeState(next);
        store(next);
      },
    }),
    [theme, resolvedTheme],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

/**
 * The theme and how to change it.
 *
 * @returns The chosen and the shown theme; without a {@link ThemeProvider}, a light theme that can't change.
 */
export function useTheme(): ThemeState {
  return React.useContext(ThemeContext);
}
