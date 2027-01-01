# Service Discovery

**Choice, per project with a backend.** How a service finds the address of another one. Setting: `service-discovery:` in [`project.yml`](../../project-file.md).
Default, and for now the only option: `dns`.

It is a choice of its own, because it isn't only about microservices: a monolith also has to find its database and its login service.

## How it works

A container gets a new IP address at every deployment. So nobody can write down where billing is. Something has to turn the **name** `billing` into today's address:

| Way | How | Needs |
|---|---|---|
| By name, over DNS | The caller asks for `billing` like for any website, and the network knows the address | Nothing. Docker does it, and so does Kubernetes |
| A register | Each service says "I am here" to a server such as Consul, and callers ask it | A further server that must never be down, and a library in every service |

A register comes from a time when platforms had no names for containers. Today the platform does it.

## DISC-01 Which one

| Option | Pick it when |
|---|---|
| [`dns`](dns.md) | Always, on one server or a few, and also on Kubernetes |

## DISC-02 Whatever is chosen

- **DISC-02a** The address of another service is a **setting**, `<NAME>_URL`: `BILLING_URL`. It is never in the code, and never put together from pieces.
- **DISC-02b** The setting is read and checked when the app starts, like every setting. A missing one stops the start, and not the first call an hour later.
- **DISC-02c** No IP addresses, also not in settings.
- **DISC-02d** Only the class that calls the service knows the setting. The rest of the app knows an interface, such as `BillingClient` (sync).
- **DISC-02e** For [events](../async/index.md), nobody needs an address. Each service knows only the broker.
