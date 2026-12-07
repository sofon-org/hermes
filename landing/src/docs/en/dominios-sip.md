# DNS and SIP domain

Each tenant has its own SIP domain (`companyx.voip.<domain>`). It is what separates tenants in Kamailio: the same extension `1001` exists in two companies as `1001@companyx...` and `1001@companyy...`.

## A single record

Create a wildcard `A` record `*.voip.<domain>` with the VPS's fixed public IP. Then each new tenant works without touching DNS. Check it with:

```bash
dig +short anything.voip.<domain>
```

## What Hermes does with the domain

- **Hermes does not query DNS.** The domain is just text registered on the tenant, through the panel or `POST /tenants`. The registration accepts any valid domain, whether it resolves or not. What makes the phone reach the server is DNS.
- **The domain cannot change once the tenant has SIP accounts.** The API answers 409, because the SIP account passwords depend on the domain. Choose it before creating accounts.

## Common cases

- **Customer with their own domain** (`voice.customer.com`): needs its own `A` record pointing to the VPS's IP.
- **No DNS, for tests:** on the phone, use the tenant's domain and set the "outbound proxy" to `VPS-IP:5060`. No need to wait for propagation.
- **TLS:** it is out of the first version. When it arrives, it needs a wildcard certificate for `*.voip.<domain>`.
