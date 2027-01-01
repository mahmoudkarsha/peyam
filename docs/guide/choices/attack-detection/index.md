# Attack Detection

**Choice, per production project with an app on a server.** Whether the gateway looks for attacks in every request. Setting: `attack-detection:` in
[`project.yml`](../../project-file.md): `none` (default) or `coraza`.

## How it works

### What an attack looks like

Every public address is tried out all day long, by programs that go through the whole internet. Most of them send the same few things:

| Kind | An example | What it wants |
|---|---|---|
| SQL injection | `?id=1' OR '1'='1` | The database answers a question that we never asked |
| Cross-site scripting (XSS) | `<script>…</script>` in a comment | A script runs in the browser of somebody else |
| Command injection | `; cat /etc/passwd` in a field | The server runs a program |
| Path traversal | `?file=../../etc/passwd` | A file that isn't meant for anybody |
| Secret files | `/.env`, `/.git/config` | Passwords that somebody forgot there |
| Known tools | A request that says "sqlmap" | All of the above, one after the other |

Text like that can be recognized. A **web application firewall** (WAF) is a program that knows hundreds of such patterns, reads every request, and counts how many of
them fit.

### Seeing, not blocking

A WAF can refuse what it suspects. Ours doesn't: it **only writes a line in the log**. The request goes on to the app as if nothing had happened.

```mermaid
flowchart LR
  visitor["Request"] --> caddy
  subgraph caddy["The project's Caddy"]
    look["Coraza reads it,<br/>and counts points"] --> pass["passes it on,<br/>always"]
  end
  pass --> app["App"]
  app -->|"answer"| visitor
  look -.->|"5 points or more"| line["One line in the log:<br/>when, who, where, which kind,<br/>how the app answered"]
  app -.->|"what only it can see"| events["security.*"]
  line --> grafana["Dashboard and alerts,<br/>or a search in the log"]
  events --> grafana
```

The reason is that a pattern is a guess. A customer called O'Reilly, a comment with HTML, or a question about SQL can look like an attack. When we only look, a wrong guess is
one line too many. When we block, it is a customer who can't order, and doesn't tell us.

What protects the app is the app: queries with parameters, checked input, permissions, and rate limits ([security](../../rules/security/index.md)). The detection says
**that somebody is trying**, and above all when something **may have worked**.

### What it can't do

- **No tool finds every attack.** Somebody who takes the time finds a way to write it that no pattern knows.
- **A stolen password looks normal.** So does a user who changes the number in an address. Only the app can see that, so every backend logs it, with every option:
  [security events](../../rules/security/security-events.md).
- **It stops nothing.** Without somebody who looks at the dashboard, or an alert that reaches a person, it is only a longer log.

### Which option

| `attack-detection:` | Pick it when | Costs |
|---|---|---|
| `none` | Nobody would look at it, or the server is small. The apps still log their own events | Nothing |
| `coraza` | The project has personal data, payments or customers who ask about it, and somebody reads the alerts. It fits best with `observability: in-project` or `external` | Memory and a little time for every request (measured), and an image that takes minutes to build |

## ATTACK-01 The project declares it

`attack-detection: none` or `coraza` in `project.yml`. It needs a gateway of our own, so it exists only for production projects with an app on a server (`deployment: coolify` or
`compose`). `guide update` then writes the gateway's image, its settings and its `Caddyfile`.

## What else we looked at

| Tool | Why not |
|---|---|
| [CrowdSec](https://docs.crowdsec.net/) | It blocks addresses, and shares them with a service outside. It needs a container more. Good, when a project really wants to block |
| [fail2ban](https://github.com/fail2ban/fail2ban) | It blocks at the server's firewall, reads log files, and can't look into a request |
| [Cloudflare](https://developers.cloudflare.com/waf/) in front | Every request, with its passwords, is readable for another company. It is the only thing here that helps against a flood of traffic |
| A rate limit alone | It is required anyway ([SEC-HTTP-07](../../rules/security/http.md)). It slows somebody down, and says nothing about what they tried |
| ModSecurity | Coraza reads the same rules. ModSecurity needs nginx or Apache, and our gateway is Caddy (DEP-GW-01) |

## Enforcement

`guide check` fails when a changed file would switch the detection off without anybody noticing: an app's site without it, an engine that is off, a log that would get parts of
requests, or an engine that blocks without an ADR.
