# Stack

**Choice, per app.** The language and framework. Each file collects that stack's own rules: structure,
doc comments, tests and layers. Setting: `stack:` of each app in [`project.yml`](../../project-file.md).

| Option | Stack | For types | Status |
|---|---|---|---|
| [`react`](react/index.md) | React + Vite (TypeScript) | web, library | Structure, code docs drafted |
| [`nestjs`](nestjs.md) | NestJS (TypeScript) | backend, library, cli | Structure, code docs drafted |
| `fastapi` | FastAPI (Python, uv) | backend, library, cli | Structure, code docs drafted |
| `spring-boot` | Spring Boot (Java) | backend, library, cli | Structure, code docs drafted |
| [`flutter`](flutter/index.md) | Flutter (Dart, Riverpod) | mobile, library | Structure, code docs drafted |

A package or command-line tool uses the stack of its language: `nestjs` for TypeScript, `fastapi` for
Python, `spring-boot` for Java. Only that stack's rules on structure, doc comments and tests apply to
it, not those about the framework. React component packages use `react`, and Dart packages `flutter`.

A stack is one page, or a folder when it has several: its `index.md` then says where everything is.

Versions and libraries are in [tech stack](../../rules/tech-stack/index.md).
