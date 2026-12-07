# Monitoring, backup and operation

## Monitoring

The Monitoring screen has two tabs: Telephony and Infrastructure.

- **Trunk down:** an active trunk that did not answer Kamailio's OPTIONS probe, sent every 15 seconds. It does not take the trunk out of routing: failover by timeout still applies. It differs from "failing", which is a trunk that is up with a very low answer rate.
- **Extension offline:** a password SIP account with no contact registered on Kamailio right now. An IP account does not register and is not monitored.
- **Alert:** the panel alerts by webhook when something goes down.
- **Infrastructure:** services, CDR queue, SIP traffic and network blocks.

### Banned IP

A client IP that Kamailio stopped serving: more requests than the pike limit in 2 seconds (banned for 5 minutes) or authentication failures above `AUTH_FAIL_LIMIT` (blocked for 15 minutes). Carriers are never banned. The Infrastructure tab lists the IPs and lets you release them.

## Backup

- **Daily:** the `backup` service makes one `pg_dump` per day in the `hermes_backups` volume, and `BACKUP_KEEP_DAYS` sets how many are kept. Configure Dokploy's volume backup to send that volume to an S3: a backup on the same disk is not a backup.
- **Restore the daily one:**

    ```bash
    pg_restore --clean --if-exists -d "$DATABASE_URL" /backups/hermes-YYYYMMDD-HHMM.dump
    ```

- **Through the panel (moving servers):** in the System menu, Backup, for the `super_admin` only. Export downloads the whole database, CDR included, in an encrypted `.hbk` file with the password you type. Without the password it does not open.

### Import on a new server

1. Bring up Postgres, run the migrations and Kamailio, and do the first access.
2. Sign in to the panel and import the file. The import only runs on a system with no companies, restores in a single transaction (if it fails, the database stays as it was) and ends the sessions.
3. Restart `api` and `worker`, run `kamailio-role.sql` on the database (the backup carries no permissions) and check the monitoring.

The file goes through the `api`'s temporary disk (`/tmp`), which needs free space of twice the backup size.

## Homer

Homer's panel is at `127.0.0.1:9080`, reached through a tunnel:

```bash
ssh -L 9080:127.0.0.1:9080 server
```

Open `http://localhost:9080` and change the default password (`admin` / `sipcapture`) on first access. Homer keeps `HOMER_KEEP_DAYS` days.

## Media statistics

```bash
docker compose exec rtpengine rtpengine-stats
```

## Panel users

- **System owner:** the `super_admin` created on the first access. There is only one, and no other user edits, blocks, deletes or resets the password of that account.
- **System administrator:** a `super_admin` who is not the owner. Internal staff, with no company, with the same permissions as the owner, except touching the owner's account.
- **Company `admin`:** sees everything of the tenant and manages the company's users.
- **Company `user`:** sees only the DIDs and SIP accounts assigned to them, and can only read.
