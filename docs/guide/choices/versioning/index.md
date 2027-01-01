# Versioning

**Choice, per project.** What gets a version number. Setting: `versioning:` in
[`project.yml`](../../project-file.md). What the numbers mean and how a release is made is the same for both:
[releases](../../rules/releases/index.md).

| Option | Choose it when |
|---|---|
| [`single`](single.md) (default) | Everything goes out together, or the project is small |
| `manifest` | Some apps reach their users at another time than the rest: an app on phones, or a published library |

## How it works

A project with an API, a website and a phone app has three apps, but is one product. Both options give the
**project** one version, the global version. It is the git tag, the tag of every image, and what you go back to in a
rollback. They differ in what the **apps** are called:

| Release | What changed | `single` | `manifest` |
|---|---|---|---|
| `1.5.0` | A new feature in all three | All apps: 1.5.0 | api 1.5.0, web 1.5.0, mobile 1.5.0 |
| `1.5.1` | A small fix in the API | All apps: 1.5.1 | api **1.5.1**, web 1.5.0, mobile 1.5.0 |
| `1.6.0` | A new page on the website | All apps: 1.6.0 | api 1.5.1, web **1.6.0**, mobile 1.5.0 |

With `single`, the phone app is now called 1.6.0, although nothing in it changed since 1.5.0. That is fine when
nobody looks at it. It is confusing when you send the app to a client, who then asks what is new. With
`manifest`, the phone app stays 1.5.0 until it really changes, and a table says which app versions belong to
which release.

The price of `manifest` is one more file, and a number to choose for every app that changed.

## Changing later

A project can start with `single` and move to `manifest` with the next release: every app keeps the number it
has, and from then on each one moves alone. Going back also works: the next global version must then be higher than
every app's own version.
