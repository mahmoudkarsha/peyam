# DNS

`service-discovery: dns`. A service has a name, and the network knows its address.

## How it works

Every Compose file has a network of its own, with a small DNS server in it. The name of a service in the file is its name in the network. Coolify does the same with the file it gets.

```mermaid
flowchart LR
  subgraph one["One Compose file"]
    orders["orders<br/>BILLING_URL=http://billing:3000"] -->|"who is billing?"| dns["Docker's DNS"]
    dns -->|"172.18.0.7"| orders
    orders --> billing["billing"]
  end
  orders ==>|"REPORTS_URL=https://reports.example.com"| reports["reports, on another server"]
```

The code is the same in both cases: it calls the address in the setting. Whether that is a name in Docker or on the internet is decided where the app is deployed.

## DISC-DNS-01 Which address

| The other service is | Its address | Who sets it |
|---|---|---|
| In the same Compose file | `http://billing:3000`: its folder name, and the port in its container | `guide update` writes it into the Compose files |
| On another server | `https://billing.example.com`, with a login ([SEC-CALL-02](../../rules/security/service-calls.md)) | The server's settings. With `microservices` the Compose file asks for it: `${BILLING_URL:?}` |
| In the full stack on your computer, while your app runs outside Docker | `http://localhost:8102` | `.env.example` |

- **DISC-DNS-01a** Services of the same Compose file don't call each other through the public address. That would leave the server, and come back through the gateway.
- **DISC-DNS-01b** The gateway has no route to a service that only other services use (SEC-CALL-01a).

## DISC-DNS-02 Several copies of a service

All copies have the same name, and DNS gives back all their addresses in changing order. That spreads the calls only roughly, because a client keeps its connection and with it the copy it
got first.

- **DISC-DNS-02a** For two or three copies that is good enough.
- **DISC-DNS-02b** With more, or when the copies are visibly not equally busy, a load balancer such as Caddy stands before them, and the setting has its name. The code doesn't change.
- **DISC-DNS-02c** A client doesn't keep an address forever. Node, Python's httpx and Java's `RestClient` look the name up again for every new connection. A connection that stays open
  notices a new container when the old one closes it, so one repeated call (DES-CALL-03) covers a deployment.

## DISC-DNS-03 Starting

A service starts, also when another one isn't there yet. It doesn't wait in `depends_on` for other apps, only for its migrations and in-memory databases. The first calls may fail, and the callers can live with that (DES-CALL-04).
