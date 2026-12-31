# Calls between services

Part of [Security](index.md). How a service knows who is calling it.

## How it works

Services in one Compose file share a **private network**. They call each other by name (`http://api:3000`), and
nobody outside can use that address. That already keeps strangers out.

It stops working when two services run in different places. The call then goes over the internet to a public address,
and everyone can send requests to a public address. The receiving service can't see from the request where it really came from,
so the caller has to **prove** who it is.

```mermaid
flowchart LR
  subgraph one["Private network"]
    api["api"] -->|"no public address"| jobs["jobs"]
  end
  api ==>|"internet: HTTPS and proof"| other["billing, on another server"]
  browser["Browser: the web app"] ==>|"HTTPS and the user's login"| api
```

A web or phone app is a special case. It runs on the user's device, and everything in it can be read there, also a
"hidden" key. An API can therefore never know that it is talking to *our* app. It can only know **which user** is
logged in, and must check what that user may do.

## SEC-CALL-01 Inside a private network

- **SEC-CALL-01a** A service that only other services use publishes no port, and Caddy has no route to it: `access: private` in `project.yml` ([access](../../choices/access/index.md)).
- **SEC-CALL-01b** Services SHOULD authenticate here too when one of them handles money, personal data or
  administration, so that one broken service doesn't open the others.

## SEC-CALL-02 Between networks

A call between services that leaves the private network MUST:

- use HTTPS, and check the certificate;
- authenticate the caller, and be refused with `401` without it. The service also checks what this caller may do.

How they authenticate (an API key, signed tokens, OAuth client credentials, client certificates) is the project's choice.
It is recorded in an ADR that names `SEC-CALL-02`.

## SEC-CALL-03 Databases stay private

A database, cache or file store is reached only from its own private network. A service in another place asks the
service that owns the data, through its API.

## SEC-CALL-04 One credential per caller

Each caller has its own credential, for each environment. It can then be replaced or withdrawn without stopping the
others, and the logs show who called. Credentials are secrets like all others ([secrets](secrets.md)).

## SEC-CALL-05 No service credentials in apps on a device

A web or phone app never contains a credential of a service, also not one that is "only for our app". When it needs a
provider that asks for a key, the backend calls that provider. Keys that a provider means to be public (such as a
GlitchTip DSN) are allowed.

## SEC-CALL-06 Enforced in CI

`guide check` fails when backends in `project.yml` have different deployments and no ADR names `SEC-CALL-02`. When
they never call each other, the ADR says that. It can't see two different servers behind the same option: that is checked in
review.
