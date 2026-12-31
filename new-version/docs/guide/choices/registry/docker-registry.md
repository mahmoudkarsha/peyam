# Image registry: your own registry:3

Part of [Image registry](index.md). The option `docker-registry`: the small open-source registry that Docker started, now
[CNCF Distribution](https://distribution.github.io/distribution/). It stores images and nothing else: no web page and no
users to manage. How you run it is not part of the project.

## DEP-REG-OWN-01 Setup in the project

Fill in `.env.registry` (DEP-REG-05):

| Setting | Value |
|---|---|
| `REGISTRY_HOST` | `registry.example.com` |
| `REGISTRY_USER`, `REGISTRY_TOKEN` | The user and password of the registry |
| `IMAGE_PREFIX`, made from these | `registry.example.com/shop/` |

Images don't have to be created first: the first push does it.

## DEP-REG-OWN-02 The login can't be limited to reading

The registry's built-in login (`htpasswd`) knows only who you are, not what you may do. Everyone who can pull can push
too. So:

- each server still has its own user, so that one can be removed without changing the others;
- when servers must not be able to push, choose another option, or put a token service in front of the registry.

## DEP-REG-OWN-03 Looking at the registry, and deleting

This registry has no web page. `guide registry` shows what is in it, with the login of `.env.registry`:

```bash
guide registry                              # menus: namespaces, images, tags, sizes
guide registry shop/api                     # the same without menus: a namespace, an image, or shop/api:1.4.0
guide registry shop --json                  # for agents and scripts
guide registry delete shop/api:3f2a91c04b7d
guide registry clean shop --days 30         # old builds that have no version (DEP-REG-03b)
```

In the menus, the arrow keys move, Enter opens, Escape goes back and Ctrl+C stops.

**How deleting works.** A tag is only a name, and several tags can name one image: `latest`, a commit and a version. Images also share layers, and the
registry stores each layer once.

```mermaid
flowchart LR
  latest([latest]) --> new["Image 1.5.0"]
  v5([1.5.0]) --> new
  v4([1.4.0]) --> old["Image 1.4.0"]
  new --> own1["Its own layer: 20 MB"]
  new --> shared["Shared layers: 180 MB"]
  old --> shared
  old --> own2["Its own layer: 20 MB"]
```

- Deleting a tag removes that name. The image goes when no tag is left.
- Deleting the old image here frees 20 MB, not 200. The tool shows the size of an image, and how much of it is **only here**.
- The registry then only forgets the image. Its disk gets the space back after its own cleanup, on the registry's server, while nobody pushes:

  ```bash
  docker exec <its container> registry garbage-collect /etc/distribution/config.yml
  ```

Rules:

- **DEP-REG-OWN-03a** `latest` and the last 5 versions of an image are refused (DEP-REG-03a). `--force` deletes them anyway.
- **DEP-REG-OWN-03b** Nothing is deleted without a yes. Without a person to ask, only `--yes` counts, and an agent uses `--yes` or `--force` only when the
  owner says so.
- **DEP-REG-OWN-03c** With a login for Coolify in `.env.coolify`, the tool asks Coolify before every deletion, and refuses an image that an app is set to run. `--force` doesn't change
  that: give the app another version and redeploy it first ([DEP-COOLIFY-03](../deployment/coolify.md)). `clean` leaves such images out.
- **DEP-REG-OWN-03d** When Coolify doesn't answer, hides the versions from the token, or has a version that isn't redeployed yet, nothing is deleted either. Here `--force` helps, for somebody who has looked on the server.
- **DEP-REG-OWN-03e** The tool only knows the apps that the Coolify token can see: no other teams, and no servers without Coolify. It says so, and you look there before deleting.

*Checked with a real registry:3 and a login: looking, deleting a tag, deleting an image, and the cleanup. Pushing, and giving a release its tag, were
checked with registry:2.*
