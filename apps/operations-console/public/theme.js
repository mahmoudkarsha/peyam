// Sets the light or dark theme before the page is drawn, so it doesn't flash. A file of its own, because the
// Content Security Policy forbids scripts inside index.html (SEC-HTTP-03).
(() => {
  let theme = null;
  try {
    theme = localStorage.getItem("theme"); // "light", "dark", or nothing: as the device
  } catch {
    // The browser blocks storage: follow the device.
  }
  const isDark =
    theme === "dark" ||
    (theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", isDark);
})();
