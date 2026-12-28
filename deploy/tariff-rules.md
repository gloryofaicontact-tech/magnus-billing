# Caller ID tariff rules

Apply migration 0005 before running the new AGI code. Normal deployments
use the migration runner. For existing local development volumes apply
0002, 0003 and 0005 in order if missing. New development volumes load them
automatically. No rules are imported or activated by the migration.

Each rule references a plan, prefix and trunk group directly. A prefix can
have Caller ID rules without a base tariff. Creating a rule never authorizes a
caller or assigns a number to an account.

| caller_id_type | caller_id | Intended match |
| --- | --- | --- |
| originating | Exact digits | Authorized CallingCard number or authenticated SIP account name |
| presented | Exact digits | Selected outbound group number or configured SIP caller ID before trunk rewriting |
| any | Empty string | Scheduled price for all eligible callers |

Preserve leading zeros. Normalize numbers consistently at import and lookup.
Confirm which identity ASTPP used before mapping the 12 exceptions.
Do not create an unrestricted price from a restricted row.

Versions are unique per plan, prefix, identity type, number and UTC start.
Windows include the start and exclude the end. A null end is open-ended.
Standard outbound calls use the longest prefix with an eligible price.
Within that prefix the order is originating, presented, any, then legacy
plan tariff. For one identity type, higher priority wins, then latest start.
A user override for the winning prefix replaces the price and blocks.
A SIP trunk group override changes routing separately. A missing match may
fall back to a shorter prefix. Use access controls for blocked destinations.
Callbacks, transfers outside the standard path, SMS and web estimates that
use the separate Yii selector do not gain Caller ID pricing here.

## Preview

Inside the deployed web image, using its existing database environment:

    php /opt/voxinnova/simulate-rate.php --user=demo --number=0760000000 --seconds=30 --origin=00123 --presented=0777000 --utc="2027-01-01 00:00:00"

Use the normalized destination after translations. An optional `--sip=NAME`
loads the SIP group and configured identity. Specify `--presented` for a
rotating group. Supplied identities are hypothetical, not proof of access.
Leading zeros matter. A single leading plus is stripped from caller IDs.
The preview is read-only, returns exit code 2 for no match, and only prices
enabled tariffs. An inactive customer can still be previewed.
It estimates an answered call before packages, DID access charges and
reseller settlement. It does not verify credit or carrier availability.

Run the regression test against a disposable MariaDB 10.11 database after
loading the seed and migrations.

    mariadb mbilling < deploy/check-tariff-rules.sql
    RATE_TEST_DISPOSABLE=yes php deploy/check-rate-selection.php

For the PHP test set RATE_DSN, RATE_DB_USER and VOXINNOVA_DB_PASSWORD
in the test environment. The simulator accepts the same connection settings.

The test rolls back its fixtures. Auto-increment counters may advance.

## Dashboard

Sign in as the root administrator (user ID 1). Open Tariffs and choose
**Tariff rules & simulator**. New rules start disabled. Choose a plan,
existing destination prefix and trunk group. Enter UTC times and a price.
Use **Edit** to enable or disable the rule. Changing a rule affects subsequent
lookups. Create a separate version with a different start time to schedule
a change. The simulator only evaluates enabled rates and accepts 1–86400
answered seconds. It cannot simulate an unsaved draft.

Keep source exports and review files outside the repository. Resolve the
source time zone, caller identity, plan and trunk group before creating
restricted rules. Preserve leading zeroes and leave uncertain entries disabled.
