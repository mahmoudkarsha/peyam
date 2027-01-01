# Instructions for AI agents

<!-- guide:start (written by `guide update`; don't edit) -->
## Project guide

This project follows the rules in `docs/guide/`. `project.yml` holds the choices made for it.

- Start with the [core principles](docs/guide/principles.md). They decide when no rule fits; a rule always wins.
- Before you change an app, read [the guide's README](docs/guide/README.md). It lists the pages for the
  whole project and for each app. Then read the pages about what you are changing.
- Before you build or change a screen, read the `DESIGN.md` of its app, if there is one.
- The guide's examples use an imaginary online shop (`orders`, `payments`). Use this project's own features instead, and
  never create these because the guide shows them.
- Breaking a rule needs an ADR in `docs/adr/` that names the rule's ID.
- Don't edit `docs/guide/`. To change a choice, change `project.yml` and run `guide update`.
- Never commit with `--no-verify`. When the hook fails, fix the cause.
- Before you say something is done, run the tests with coverage, and then `guide check`.
<!-- guide:end -->
