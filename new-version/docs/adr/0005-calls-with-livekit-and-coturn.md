---
status: "accepted"
date: 2026-12-31
---

# Calls go through LiveKit and coturn, and each can be switched off

## Context and Problem Statement

A call between two people goes directly from one to the other. For that, a relay (TURN) helps where a network blocks it. A group call, and every call that is recorded, goes through a media server. The guide has no choice for either, and Peyam uses coturn, LiveKit and LiveKit Egress, which work.

## Considered Options

- Keep coturn, LiveKit and Egress as parts of this project, built like the guide's other services
- A paid service for calls
- Only calls between two people

## Decision Outcome

Chosen option: "Keep coturn, LiveKit and Egress as parts of this project", because the calls of our customers stay on our server, and nothing has to be bought.

- Each has a folder in `infra/docker/` with a fixed version, limits for memory and processor, a health check and a network of its own, as DEP asks of every service. Ports that must be open to the internet are written down in `infra/README.md`.
- They run on the same server and in the same Coolify project as the rest, and are **switches**: a server without them runs everything else, and the apps then don't offer group calls or recording. Their addresses are settings, so they can move to a server of their own without a new release.
- The secret of each belongs to the API and to that service only.

### Consequences

- Good, because one server is enough at the start
- Bad, because recording needs about four processor cores and 4 GB of memory while it runs: a busy server becomes slow for everybody. Then Egress moves first
- Bad, because the relay and the media server need open UDP ports, which don't pass Caddy

### Confirmation

A real call through each of the three with Docker, before the replacement.
