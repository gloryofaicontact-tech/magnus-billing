# BP usage audit · 28 December 2026

Scope: the signed-in VoxPBX customer calls, customer summary and reseller summary
for the current partial reporting day, the rate-group audit and the 28 December
origination export. The account timezone is America/Santiago. This is not a
multi-month usage history.

## Evidence and development decisions

| Observed use | BP comparison | Decision |
| --- | --- | --- |
| Three customers, 127 attempts, 32 completions, 66:05 talk and 80:30 billed | Individual call records store both durations. The per-user grid exposed one duration with integer minutes. | Preserve fractional minutes and add daily totals with both durations, answer ratio, average and longest talk time, revenue, cost and margin. |
| 741,682 ordinary prices and 12 numeric Caller ID exceptions | All matched by plan and prefix, plus originating number for the exceptions. | Keep exact matching. No evidence of wildcard patterns in the export. |
| 30/30, 60/30, 60/60 and 53 active 15/6 entries on one traffic-bearing plan | BP stores the same block sizes. | No rounding changes without matching calls around the 15-second boundary. |
| Three plans with completions in the earlier group audit use priority routing | BP supports ordered trunk groups. Other assigned plans use LCR or percentage settings. | No new routing engine. Random selection in BP does not establish weighted percentage parity. Verify actual weights and traffic first. |
| Reseller report returned zero records for this day | No current evidence of reseller settlement activity. | Defer. Package usage, automated notifications, inheritance and rate history remain unverified. |

## Repeatable checks

Run `deploy/audit-voxpbx-rates.sql` with the MariaDB client against BP's
mbilling database containing the dated snapshot. The script uses a temporary
plan lookup and does not update rates. On the audit date no base rows were
missing and every exception had one matching rule. No differences were found
in price, initial block, subsequent block, connection charge or grace time.
The comparison does not prove effective-date, identity selection or routing parity.

The source contained 740,444 active and 1,250 inactive entries. All imported
BP rows were disabled. Never enable the entire import together. The unassigned
trunk group had no members. The 12 rules use the approved originating mapping,
which still needs live confirmation against caller rewriting.

## Local reporting

Root users can open **Daily customer summary** from the per-user summary
toolbar or the tariff rules dialog. It reads current BP CDR and failed CDR
tables only. Each record counts as one attempt. It does not import VoxPBX
history, combine retries, include archived CDRs or reconstruct missing times.
Billing time follows BP's recorded session time. The BP block-time setting was
enabled when audited. Durations are minutes and seconds, amounts use BP's
existing currency, and margin is revenue less cost.
