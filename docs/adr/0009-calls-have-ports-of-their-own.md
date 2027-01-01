---
status: "accepted"
date: 2027-01-01
---

# The media server and the relay have open ports of their own, and recording has its own key

## Context and Problem Statement

[ADR 0005](0005-calls-with-livekit-and-coturn.md) says that calls run on the same server as the rest. The guide says that only the gateway can be reached from outside (DEP-SRV-02, DEP-COOLIFY-01). But the sound and the picture of a call are UDP packets that no web server passes on. And a program that takes packets from strangers, or that opens a call in a browser to record it, shouldn't be able to reach more than it needs.

## Considered Options

- The containers use the network of the server itself (`network_mode: host`), as the old version did
- They have networks of their own, and publish only the ports of the media
- A server of their own from the start

## Decision Outcome

Chosen option: "They have networks of their own, and publish only the ports of the media", because everything else of them stays closed even when a firewall is missing: UFW doesn't stop ports that Docker publishes.

- **Five ports are open beside the gateway's**, all written down in [infra/README.md](../../infra/README.md#ports-that-are-open-to-the-internet): LiveKit takes all media on one UDP port and one TCP port. The relay has 3478 and a range of 80 ports. This leaves DEP-SRV-02 and DEP-COOLIFY-01 of the guide, and `guide check` reports these five as problems. It has no way to allow them.
- **Joining a call goes through the gateway**, with TLS. It passes on only `/rtc`. The addresses that make rooms, end them and start recordings answer `404` from outside. So does the address where LiveKit tells the API about a call.
- **On this computer** they are in files of their own, `compose.calls.yml`, `compose.relay.yml` and `compose.recording.yml`, because `guide check` allows published ports there. On a server they are profiles in one file, because Coolify reads only one.
- **Recording is reached through LiveKit only.** LiveKit and Egress talk through a small Redis of their own. The project's Redis lets a login reach only keys that begin with the name of its app, and LiveKit can't name its keys. One more login without that limit could read the jobs.
- **Egress has a key of its own for the storage**, which can write below `recordings/` and can neither read nor list. The API doesn't send it a key: a key in a request would pass through LiveKit and Redis.
- **Egress comes from its maker as it is**, without a folder in `infra/docker/`, unlike ADR 0005 says. An image of our own would add nothing but its settings, and every build and every push would carry 1.3 GB. ClamAV is used the same way.
- **LiveKit doesn't know the relay.** The secret of the relay belongs to the API and to the relay. And the relay can't pass anything on to a media server on the same server: that is a private address for it, and it refuses those.

### Consequences

- Good, because the packets of strangers arrive in containers without rights, which reach no database
- Bad, because a network that lets nothing out but the ports 80 and 443 has no calls. LiveKit could take port 443 only on an address of its own
- Bad, because 80 ports are about twenty calls at the same time that need the relay, and Docker runs a small program for each of them
- Bad, because Coolify adds one network that all services share. So on a server the own networks aren't a wall, and nothing there may answer without a login

### Confirmation

Tried with Docker on a computer: the relay refuses every private range, and LiveKit's other addresses answer `404` through the gateway. What only a real server shows is a list in [infra/README.md](../../infra/README.md#what-only-a-real-server-proves).
