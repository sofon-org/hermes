# DIDs and SIP accounts

## SIP account

A telephony identity inside a tenant, which originates and receives calls. It authenticates in two ways:

- **By password:** the phone registers on Kamailio.
- **By IP:** the source address authenticates the account, without a password. This is the case of a tenant's own PBX with a fixed IP. An IP account does not register and is not monitored.

A new account's password appears only once on screen.

The **default area code** is the area code assumed when the account dials a local number without one. **Normalization** converts any dialed format (0 plus area code, no area code, +55, carrier code) to E.164.

## DID

A public number (E.164) of a tenant, which receives inbound calls coming from any registered carrier. The DID does not store the carrier.

### DID in stock

It is a bought, free DID, with no tenant and no destination. Whoever calls it gets "number does not exist" (404/1), as with a DID that does not exist. Assigning it to a tenant picks the destination. Returning it to stock deletes the destination and removes the number from the accounts' default caller ID.

### DID destination

Where the inbound call goes: **a SIP account or an IP**. In both forms the call stays within the tenant's channel limit.

## Caller ID and open caller ID

- **Caller ID:** the origin number shown on an outbound call. It must be a DID of the tenant itself.
- **Default DID:** the DID that replaces the caller ID when the account presents a number that does not belong to the tenant. With no default DID, the call is refused.
- **Open caller ID:** an account with this permission presents any origin number (the end customer's), read from `P-Asserted-Identity`, `Remote-Party-ID` or `From`. The permission is per account, not per tenant.

## Channel limit

The maximum number of simultaneous calls, counted separately for inbound and outbound. The tenant's limit is the company's ceiling. The SIP account's is a sublimit (empty means "Tenant default") that never goes above the ceiling. Both apply together: the call only goes through if it fits in both.

## Internal call and emergency

- **Internal call:** between two SIP accounts of the same tenant, it does not go through any carrier.
- **Emergency number:** a short 3-digit number, from 190 to 199. It skips normalization, goes out as dialed, is never a blocked destination and does not use the channel limit. An account with a 19x extension loses that extension.

## Tenant status

Active or blocked. A blocked tenant neither starts nor receives new calls, and calls in progress continue. The block is manual (done in the panel) or from IXC, for an overdue contract. The IXC one is undone when the contract is valid again, the manual one is not.
