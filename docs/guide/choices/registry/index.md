# Image registry

**Choice, per project.** Where the project's Docker images are kept. Setting: `registry:` in
[`project.yml`](../../project-file.md). Only projects with an app on a server have it: apps on Cloudflare or GitHub
Pages have no images.

| Option | Choose it when | Name of the image `api` |
|---|---|---|
| [`docker-registry`](docker-registry.md) (default) | You run your own simple registry | `registry.example.com/shop/api` |
| `forgejo` (default with `repository: forgejo`) | You already run Forgejo, and want a web page and cleanup rules for images | `git.example.com/acme/shop/api` |
| `ghcr` | Your code is on GitHub, and you don't want to run a registry | `ghcr.io/acme/shop/api` |
| `docker-hub` | The images are public, or you have a paid plan | `docker.io/acme/shop-api` |

Libraries are not images. They have their own choice: [package registry](../package-registry/index.md).

## How it works

A registry is the place between building and running. Whoever builds the images **pushes** them there, and every
server **pulls** them from there. The two never talk to each other, and no server needs the source code.

```mermaid
flowchart LR
  build["CI, or your computer"] -->|"push: may write"| registry["Registry"]
  registry -->|"pull: may only read"| staging["Staging"]
  registry -->|"pull: may only read"| production["Production"]
```

Every registry speaks the same language, so `docker push` and `docker pull` work with all of them. Only two things
differ: **the name** of an image, which starts with the address of its registry, and **how you log in**.

That is why the project has just one setting for it, `IMAGE_PREFIX` ([DEP-IMG-02](../../rules/images/index.md)). It is
everything before the image's own name, with its last character:

| Registry | `IMAGE_PREFIX` | `${IMAGE_PREFIX}api` |
|---|---|---|
| Names with several levels | `registry.example.com/shop/` | `registry.example.com/shop/api` |
| Docker Hub, where a name has only two parts | `docker.io/acme/shop-` | `docker.io/acme/shop-api` |

The Compose files and scripts are the same for every registry.

## DEP-REG-01 One registry per project

- **DEP-REG-01a** All images that the project builds are in the registry that `project.yml` names: the apps, and the
  databases and backups too.
- **DEP-REG-01b** Where images are built, the scripts make `IMAGE_PREFIX` from the settings in DEP-REG-05. On each server, it is
  in the environment. It is never written into a Compose file.
- **DEP-REG-01c** Another registry (GitLab, a cloud provider's) needs an ADR.

## DEP-REG-02 Private, with one login for writing and one for reading

- **DEP-REG-02a** Images are private, unless the project is open source. An image contains the whole built app.
- **DEP-REG-02b** Whoever builds has a login that may push. Servers have another one, which may only pull, when the
  registry can tell them apart. Someone who gets into a server then can't replace the images of every other server.
- **DEP-REG-02c** The login is a token made for this purpose, never a person's password. It is kept in the CI's own store
  (DEP-CI-05), in the server's settings, or in `.env.registry` on your computer (DEP-REG-05). It is never in git.

## DEP-REG-03 Old images are deleted, released ones are kept

- **DEP-REG-03a** Never delete an image that production runs, or may go back to
  ([rollback](../../rules/releases/rollback.md)). Keep at least the last 5 released versions, and `latest`.
- **DEP-REG-03b** Images that only have a commit as their tag MAY be deleted after 30 days.
- **DEP-REG-03c** One image can have several tags: `latest`, a commit and a version
  ([DEP-IMG-03](../../rules/images/index.md)). Some registries delete the **image**, and all its tags go with it. So look at
  every tag of an image before deleting it.

- **DEP-REG-03d** With the option [`docker-registry`](docker-registry.md), `guide registry` shows and deletes images by these rules, and asks Coolify what runs.

## DEP-REG-04 Moving to another registry

1. Change `registry:` in `project.yml`, and run `guide update`.
2. Copy the version that production runs, and the one before it, so a rollback still works:

   ```bash
   docker buildx imagetools create --tag <new prefix>api:1.5.0 <old prefix>api:1.5.0
   ```

3. Fill in the new `.env.registry` (DEP-REG-05), or change the variables in the CI. Change `IMAGE_PREFIX` on each server, and
   log in there.

## DEP-REG-05 The project logs in by itself

Each project has the settings of its own registry, so you can work on several projects with different registries and tokens.

| File | In git | What it is |
|---|---|---|
| `.env.registry.example` | Yes | The settings that this registry needs, without values |
| `.env.registry` | **Never** | Your copy, filled in |
| `scripts/lib/registry.sh` | Yes | The registry's address, and how its image names start |
| [`scripts/registry-login.sh`](../../../../scripts/registry-login.sh) | Yes | Tries the login, and shows the `IMAGE_PREFIX` for your servers |

```bash
cp .env.registry.example .env.registry    # fill it in
scripts/registry-login.sh
```

| Registry | Settings, next to `REGISTRY_USER` and `REGISTRY_TOKEN` |
|---|---|
| `docker-registry` | `REGISTRY_HOST` |
| `forgejo` | `REGISTRY_HOST`, `REGISTRY_OWNER` |
| `ghcr`, `docker-hub` | `REGISTRY_OWNER` |

- **DEP-REG-05a** A script stops and names every setting that is missing. A CI sets the same names as environment variables, and these win
  over the file.
- **DEP-REG-05b** The settings have a file of their own, not `.env`: the apps read that one, and never need this token.
- **DEP-REG-05c** `push.sh` and `tag-images.sh` log in for themselves only, and forget the login at the end. Your own `docker login` doesn't change.

## Enforcement

`guide check` fails when `registry` is set but no app runs on a server, or when a Compose file puts a `/` after
`${IMAGE_PREFIX}`. It also fails when git can see `.env.registry`.
