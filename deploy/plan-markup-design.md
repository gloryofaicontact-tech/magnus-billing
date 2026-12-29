# BP plan-level voice markup

Proposed design for MagnusBilling-Source (BP). No production change is authorized by this document.

## Evidence and scope

The December 28 export audit lists 28 groups. Seven have active customers (13 total). Prime Path-UAE, E-Worldwide, DDNEW, Dialog and Konsept BPO have 50%, K-NEW-Paltinium has 37%, SLT has 0%. Other groups include 5%, 55%, 80% and 100%. Refresh before rollout. Routing type Percentage is independent of price markup.

On December 29, five one-minute India calls showed $0.0690 debit and $0.0230 cost. The SIP suffix matched a Prime Path-UAE account in the export. Its ordinary prefix 91 price of $0.0460 plus 50% fits. This is a candidate regression fixture, not proof of the account mapping or every billing rule. India Premium Quality at $0.0345 plus 100% also yields $0.0690. Confirm full account and selected plan, prefix, currency, effective date, billed seconds and caller identity from source records before enabling. Use read-only reports and exports. Never place test calls on VoxPBX.

## 1. Lock the pricing contract

- Keep imported selling tariffs unchanged. Select the actual call plan including technical prefix, then the longest eligible prefix. Preserve originating, presented, scheduled any, standard tariff precedence and user overrides. Preserve routing independently.
- Proposed ordinary rate = base selling price per minute x (1 + markup percent / 100). Apply once after selection, before timeout. Carry immutable base, percentage, effective price, winning source and IDs through retries and hangup. Changes only affect newly priced calls.
- Proposed user-specific negotiated rates are final. Proposed scheduled and Caller ID rates are base prices. Verify both policies before enabling affected plans. Never enable the 12 restricted rules as part of markup rollout. Check for pre-marked prices and previous batch increases.
- Keep connection and other fixed fees unchanged. Preserve minimum time, free calls, offers, package allowances, block rounding and failed-call handling. Exclude inbound DID fees, internal calls, SMS, provider cost, agent wholesale rates and call-shop prices. Verify downstream margin and reseller accounting.
- Confirm precision with fractional examples. BP rounds to six decimals in Magnus and CalcAgi. Compare rounding per minute versus rounding only the final charge against source CDRs. Use decimal arithmetic and one documented rounding rule. Preserve the zero-percent path exactly.
- Gate any plan with an unresolved pricing path. Check calling cards, forwarded external legs, callback legs, transfers, campaigns, API calls and agent accounts separately. Classify each leg by who pays. Prevent both bypass and applying markup twice.

## 2. Implementation sequence

1. Add next migration (currently 0006) via deploy/migrate.php. Add pkg_plan.markup_percent DECIMAL(7,4) NOT NULL DEFAULT 0, proposed range 0 through 100 inclusive. Validate server-side and in UI. Reject invalid values and unauthorized writes. Handle omitted fields without resetting existing values. Check new and existing installations, backups, plan cloning, imports and API round trips.
2. Update protected/models/Plan.php, protected/controllers/PlanController.php, app/model/Plan.js and classic/src/view/Plan form/list. Verify deployed compiled assets. Limit editing to authorized pricing admins, log actor, old/new value and time. Show affected customer count and sample effective price before saving. Label base prices explicitly in tariff edits, bulk updates and re-importable exports.
3. Implement one shared price resolver. In resources/asterisk/SearchTariff.php resolve after pkg_user_rate. Cover TariffContext.php rule and ordinary queries without a per-prefix query loop. Trace Magnus.php, CalcAgi.php, CallbackAgi.php and SipTransferAgi.php. Use the same effective rate for credit authorization, timeout, spoken price, debit and call record. Preserve agent and provider inputs. Check timeout against whole billing blocks and fixed fees.
4. Align resources/asterisk/RatePreview.php, deploy/simulate-rate.php, protected/components/SearchTariff.php, Plan::searchTariff and customer rate displays. Keep SMS callers isolated. Where caller identity is missing, label estimates as conditional. Admin preview shows base, applied percentage, effective price, blocks, fees and total. Customers see payable rates.
5. Extend RATE_SELECTED diagnostics and persist a per-call price snapshot linked to the billing record. Reports use historical debits and snapshots, never today's plan to reconstruct past charges. Leave historical snapshots unknown. Reconcile balance delta, CDR, revenue, provider cost and margin. Avoid logging full phone numbers.

## 3. Release gates

- Extend deploy/check-rate-selection.php, deploy/check-rate-http.mjs and deployment tests. Cover 0, 5, 37, 50, 55, 80, 100 and fractional percentages, invalid input, permissions, clone and omitted-field saves. Test zero and very small rates. Example $0.0460 at 50% gives $0.0690 for 60 billed seconds and $0.1380 for 120.
- Exercise longest prefix, technical plan, active windows, Caller ID only, user override, routing override, retries, simultaneous calls, insufficient and exact credit, mid-call edits, unanswered calls and free minutes. Test 1 second below, at and above boundaries for 15/6, 30/30, 60/30 and 60/60. CalcAgi uses total duration modulo the increment. Verify 16 seconds on 15/6 against source before changing anything.
- Replay matched source calls offline for each active plan and exceptional price type. Compare billed seconds, exact debit and displayed precision. Require zero unexplained differences. If no evidence exists, keep that plan out of activation. Benchmark lookup latency on the imported dataset.
- Back up BP and verify restore. Deploy additive schema first, then compatible code and UI with all percentages at zero. Confirm unchanged balances and preview results. Use an isolated clone of the test plan and a controlled destination for an approved pilot. No live customer changes during the pilot.
- Prepare a dry-run mapping of source group to BP plan ID, current and proposed percentage, customer count, conflicts and expected debit changes. Review before activation. Enable one verified plan at a time with separate approval. Monitor first calls for debit mismatches and credit overruns.
- Rollback on any mismatch. Restore prior percentages for new calls, let in-flight calls complete with captured prices, preserve audit records and review affected debits before any adjustment. Roll back application assets together if necessary. Keep additive schema intact.
