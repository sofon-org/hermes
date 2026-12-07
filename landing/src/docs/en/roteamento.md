# Routes, groups and rates

## Trunk and carrier

The **carrier** is the telecom company that completes outbound calls and delivers inbound ones. The **trunk** is the connection to it: how Hermes authenticates (by IP or by registration) and how the number is rewritten for it.

## Trunk group

An ordered list of trunks. The call tries the first and moves to the next on failure. The group's ordering has three modes:

| Mode               | How it orders                                                                                                                                                      |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `manual` (default) | Only the order of the list.                                                                                                                                        |
| `lowest_cost`      | For each route that points to the group, the order comes from the destination's rate, cheapest to most expensive. A trunk with no rate goes last, in manual order. |
| `random`           | Active trunks are shuffled on every call. Those that fail follow as failover in the drawn order.                                                                   |

## Route

A rule that links a destination number pattern (landline, mobile, 0800, international) to a trunk group. A route plan gathers the routes, and each company uses one plan.

## Rate

What a trunk charges the provider for a destination prefix (E.164 without `+`):

- **Cost per minute.**
- **Connection fee:** a fixed amount per answered call.
- **Minimum:** the minimum billed duration, in seconds.
- **Increment:** the billing block, in seconds.

"30/6" means a 30-second minimum and a 6-second increment. The longest prefix that matches the destination applies. The cost of an answered call is:

```
fee + max(duration, minimum) rounded up to the increment / 60 * cost per minute
```

An unanswered call costs zero. The rate is cost, not selling price.

To get started, the Rates screen offers a template with every Brazilian landline and mobile prefix (XLSX and CSV, one `55DDD` prefix for landline and one `55DDD9` for mobile per area code). The template values are samples only: adjust them to the carrier contract before importing. The import reads CSV (`prefix;cost;increment;minimum;fee` columns as in the dialog); if you edit the XLSX, save it as CSV.

## Estimated cost

The CDR returns the estimated cost of each answered outbound call (`estimatedCost`), computed on read from today's rate of the trunk that answered, and the rate used (`appliedRate`). It is not a CDR column: it changes if the rate changes after the call.

## Blocked destinations

A number pattern that no SIP account can dial by default, such as international, 0300 and 0900.

## Destinations and sale plan

- **Destination:** an item of the catalog of prefix names (for example "Mobile SP (11)"). It only names and groups, it has no price.
- **Destination pack:** a ready-made list of destinations, installed at once. Installing again does not duplicate.
- **Sale plan:** the set of prices a company pays per destination. Each company has one, and new ones get the default.
- **Margin:** sale minus cost of an answered call, stored in the CDR next to both values.
