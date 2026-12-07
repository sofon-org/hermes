# What Hermes is

Hermes is a SIP softswitch for providers that serve customer companies (SIP trunking), built with Kamailio, RTPengine, Docker and TypeScript. It receives and originates those companies' calls, routes them to the carriers and records every call for reporting. Use is unlimited, controlled only by the limit of simultaneous channels. It is not a PBX.

## The pieces

| Piece                          | Role                                                                                                               |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| Kamailio 6                     | SIP proxy: receives and originates the calls and picks the carrier. Configured only through environment variables. |
| RTPengine                      | Relays the audio without transcoding. Runs in userspace and, on a VPS, can use kernel mode.                        |
| API, worker and panel          | Records, routes, rates and reports. The worker writes the CDR, reloads Kamailio and monitors.                      |
| PostgreSQL, Redis and RabbitMQ | Kamailio reads `kam_*` views in Postgres. The CDR goes through a durable queue before becoming a row.              |

Only the proxy and the media relay sit in the call path. The rest handles signup, rates and reports.

## The concepts

- **Tenant:** a customer company. Fully isolated from the others, with its own SIP domain.
- **SIP domain:** the tenant's exclusive domain (for example `company.voip.yourdomain.com`), which scopes the SIP account names. See [DNS and SIP domain](#/docs/dominios-sip).
- **SIP account:** a telephony identity inside a tenant, authenticated by password or by IP.
- **DID:** a public number (E.164) of a tenant, which receives inbound calls. See [DIDs and SIP accounts](#/docs/numeros-e-contas).
- **Carrier and trunk:** the carrier completes outbound calls and delivers inbound ones. The trunk is the connection to it.
- **Trunk group and route:** the group is an ordered list of trunks, and the route links a number pattern to a group. See [Routes, groups and rates](#/docs/roteamento).
- **CDR:** the record of each call, kept for 2 years. See [Calls (CDR) and SIP errors](#/docs/cdr).

## Where to start

1. Bring up the development environment: [Run in development](#/docs/desenvolvimento).
2. To put it live on a VPS: [Production deploy](#/docs/deploy).
3. After the first access, register a company, a trunk and a route in the panel.
