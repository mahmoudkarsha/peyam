const { existsSync } = require("node:fs");

/** @type {import("dependency-cruiser").IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "no-circles",
      comment:
        "Features and contexts never depend on each other in a circle (STR-DEP-01).",
      severity: "error",
      scope: "folder",
      from: { path: "^src/(features|contexts|contexts/[^/]+/features)/[^/]+$" },
      to: { circular: true },
    },
    {
      name: "import-not-found",
      comment:
        "An import that isn't found isn't checked either: look at `paths` in the tsconfig.",
      severity: "error",
      from: { path: "^src/" },
      to: { couldNotResolve: true, path: "^(@/|[.])" },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    // Counts `import type` too: the feature still can't change without the other.
    tsPreCompilationDeps: true,
    // Vite's starter keeps the settings of `src/` in a file of its own.
    tsConfig: {
      fileName: existsSync("tsconfig.app.json")
        ? "tsconfig.app.json"
        : "tsconfig.json",
    },
  },
};
