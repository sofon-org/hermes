# Calls (CDR) and SIP errors

## The CDR

The record of a call: origin, destination, tenant, SIP account, trunk, duration and end reason. It is kept for 2 years. The panel filters by period, company, trunk, direction and result, and exports to CSV, Excel and PDF.

Each company's time zone (`America/Sao_Paulo` by default) defines how the panel shows times and how the filter's period is read. The database and the CSV stay in UTC.

## The durable queue

Kamailio leaves each CDR on RabbitMQ's `cdr-insert` queue, and the worker writes it to Postgres:

- Worker or database down: the CDR waits in the queue.
- RabbitMQ down: Kamailio writes straight to Postgres.

## Failure reason

The reason a call did not complete, reported to the caller by SIP and Q.850 code: account offline, busy, DID does not exist, tenant blocked, channel limit, blocked destination, carriers failed.

### Most common SIP codes

| Code    | Meaning                        |
| ------- | ------------------------------ |
| SIP 486 | Busy                           |
| SIP 404 | Number does not exist          |
| SIP 408 | No answer from the destination |
| SIP 480 | Destination unavailable        |
| SIP 503 | Service unavailable            |
| SIP 603 | Declined by the destination    |

### Most common Q.850 causes

| Cause    | Meaning                 |
| -------- | ----------------------- |
| Q.850 16 | Call cleared normally   |
| Q.850 17 | User busy               |
| Q.850 19 | No answer from the user |
| Q.850 21 | Call rejected           |
| Q.850 28 | Invalid number format   |
| Q.850 34 | No circuit available    |

## IP that refused

The address of whoever answered the failure on the network, stored in the CDR as `reject_ip`: the carrier on outbound, the SIP account's phone on inbound. It shows whether the problem is at the destination or in Hermes. It is empty when Hermes itself refused (account offline, limit, block) or when nobody answered (timeout).

## Fraud alert

The record that a SIP account went over the limit of calls to a carrier in one minute. It only warns, it does not block.
