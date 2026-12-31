# Database Viewers

**Choice, per project with a database.** Whether there is a web page to look into the databases. Setting: `db-viewer:` in
[`project.yml`](../../project-file.md): `none` (default), `local` or `server`.

## How it works

A database viewer is a small web app that shows what is in a database: its tables, their rows, and the answer to a query that somebody types.
Each kind of database has its own, because a table, a document and a graph need different pages.

```mermaid
flowchart LR
  subgraph computer["A developer's computer: local"]
    dev["Developer"] -->|"localhost:8120"| v1["viewer"]
    v1 -->|"full login"| d1[("local data")]
  end
  subgraph srv["A server: server"]
    person["One of us"] -->|"postgres-viewer.example.com"| proxy["proxy with HTTPS,<br/>if there is one"]
    proxy --> caddy["the project's Caddy<br/>asks for the password"]
    caddy --> v2["viewer, without a port"]
    v2 -->|"login that can only read"| d2[("real data")]
  end
```

The two are very different. On a developer's computer the data is made up, and nobody else can reach the page. On a server the page shows **everything
about every customer** to whoever gets in. So there it has two locks that don't depend on each other: the gateway's password decides who sees the page, and
the database's own login makes sure that nothing can be changed, also when the first lock fails.

### Which option

| Option | Choose it when |
|---|---|
| `none` | Everybody is used to a program on their own computer, such as DBeaver |
| `local` | Developers want to look at their data without installing anything. No risk |
| `server` | People must look at real data often, and can't use an SSH tunnel |

**Without `server`, there is still a way to look at a server's data**, and it is the safer one: a program on your own computer, through SSH. Nothing new
runs on the server, and only people with an SSH key get in. The containers have no ports, so the tunnel goes to the container's address:

```bash
docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}} {{end}}' <the database container>    # on the server
ssh -L 15432:<that address>:5432 you@server                                                             # on your computer
```

The program then connects to `localhost:15432`. It needs a login too: use one that can only read
(DEP-VIEW-05), not the owner's.

## DEP-VIEW-01 One viewer for each kind of database

| Database | Viewer | Shows |
|---|---|---|
| `postgres`, `pgvector`, `timescale` | [pgweb](https://github.com/sosedoff/pgweb) | One database, so each database gets its own |
| `mongodb` | [mongo-express](https://github.com/mongo-express/mongo-express) | Every database of the container |
| `valkey`, `redis` | [Redis Insight](https://redis.io/docs/latest/operate/redisinsight/) | The cache and the store |
| `memgraph` | [Memgraph Lab](https://memgraph.com/docs/memgraph-lab) | The graph |
| `arcadedb` | Studio, a part of ArcadeDB itself | Every database of the container |

- **DEP-VIEW-01a** `guide update` adds the ones that the project's databases need. A service is called `<database>-viewer`, or
  `<database>-<app>-viewer` for the database of a further backend.
- **DEP-VIEW-01b** They are other people's images, used as they are, with a fixed version ([DEP-IMG-05](../../rules/images/index.md)). They run without any
  special rights of the system (`cap_drop: [ALL]`, `no-new-privileges`) and with a memory limit.
- **DEP-VIEW-01c** An app never depends on a viewer. Stopping it changes nothing for users.

## DEP-VIEW-02 Where they run

| `db-viewer` | `compose.dev.yml` | `compose.yml`, the full stack | On servers |
|---|---|---|---|
| `none` | – | – | – |
| `local` | Yes | – | – |
| `server` | Yes | Yes, with the password, to try it | Yes, with the password |

- **DEP-VIEW-02a** In `compose.dev.yml` their ports start at 8120, and at 8130 in the full stack. They are open to this computer only (`127.0.0.1`).
- **DEP-VIEW-02b** In `compose.dev.yml` there is no password in front, and pgweb, mongo-express and Redis Insight are logged in with full rights: it is the
  developer's own test data. Memgraph Lab and Studio ask for a login. It is in `.env`.
- **DEP-VIEW-02c** On a server a viewer MUST NOT publish a port. The only way in is the project's gateway (server.md).
- **DEP-VIEW-02d** Real data is never copied to a computer to look at it there ([DATA-SEED-05](../../rules/data/seed-and-test-data.md)).

`guide check` finds a viewer on a server that `project.yml` doesn't mention, and one with a port.
