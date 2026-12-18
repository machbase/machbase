---
type: dbms-v2
title: "From question to verified answer"
weight: 10
toc: true
original: /dbms/reference/ai-agent-reference/guide-agent/
description: "Identify the user’s intent and the operational impact, then decide what to address first."
nextstep: reference/ai-agent-reference/task-map
---

{{< dbms_since >}}

To answer “Can I delete the raw data?”, first establish how far back reports read aggregates and how much raw data you need to investigate a failure. Giving the AI agent a concrete scenario like this helps narrow down the checks.

> On 9.0 Standard, we collect raw TAG data every second and create a one-minute ROLLUP.
> Our dashboard reads a year of one-minute averages. Failure investigations require the last 30 days of one-second measurements.
> What should I check before deleting raw data older than 30 days, and how will I know when each check has passed?

Check the actual deletion cutoff in [Retention policies and raw data](/dbms-v2/operations/admin/policy-data-retention/). Compare the historical data needed to [rebuild a ROLLUP](/dbms-v2/tables/rollup/rollup-rebuild/) with what you can [restore from backup](/dbms-v2/cookbook/check-restore/).

## Question classification {#question-classification}

A question can cover several tasks. If “Historical data is missing after migration,” check the connected database and the scope of the migration first. Investigate performance when you have evidence that queries are slow.

| Question Type | Information to include | First Reference |
|---|---|---|
| Installation and upgrades | Current and target versions, operating system and whether existing data must be retained | [Installation and upgrades](/dbms-v2/operations/install/) |
| Table selection and design | Two example input rows, columns to update and retention period | [Schema design](/dbms-v2/schema-design/) |
| SQL syntax and functions | Actual column names and types, and one expected result row | [SQL Reference](/dbms-v2/sql/) |
| SDK integration | Language, runtime environment and version of the driver actually loaded | [Development and integration](/dbms-v2/connect/) |
| Support and restrictions | Edition, table type and the command that failed | [Support Scope and Constraints](/dbms-v2/reference/support-scope-constraints/) |
| Operations and recovery | Last known good state, backup coverage and acceptable downtime | [Operations and recovery](/dbms-v2/operations/admin/) |
| Errors and performance | Full error text, execution time and any unusual inputs or conditions | [Troubleshooting](/dbms-v2/troubleshooting/) and [Performance tuning](/dbms-v2/operations/tuning/) |

## How to prepare an answer {#how-to-prepare-an-answer}

{{< v2-path "From question to verification" "Task and target" "Terms and support conditions" "Syntax and procedure" "Verify a sample result" >}}

1. Identify the version and the exact target. Tables with the same name can coexist on one server.
2. Map the user’s terminology to actual features using [Terms that are easy to confuse](/dbms-v2/reference/ai-agent-reference/terminology-disambiguation/).
3. Check the combination in the [support matrix](/dbms-v2/reference/ai-agent-reference/support-matrix/) and the [list of restrictions](/dbms-v2/reference/ai-agent-reference/constraints-index/).
4. Check the SQL syntax, API forms and operating procedures on the relevant feature pages. Compare the inputs with the expected results.
5. Separate preparation, statements to run, verification and cleanup of practice objects. For anything still unverified, list the information needed or explain how to obtain it.

For the retention question above, you should be able to verify three things independently.

- For the **dashboard**, compare sample intervals to confirm that it can read aggregates as far back as required.
- For **failure investigations**, check the actual measurement timestamps and raw row count for the most recent 30 days.
- For **historical corrections**, check that you can restore the raw data needed to rebuild aggregates. Minute averages alone cannot recover individual measurements taken each second.

## Evidence and links {#evidence-and-links}

In a public answer, give the relevant feature page on `docs.machbase.com` and the version it covers. If your result differs from the documentation or example, compare the server version, edition, table definition and options first. Descriptions of earlier behavior remain important to readers running those versions.

When sharing something you reviewed in v2, find the original page in the [published URL map](/dbms-v2/reference/ai-agent-reference/canonical-url-map/). Identify any behavior beyond the documentation as an observation from the actual environment.

## Safety {#safety}

Distinguish diagnostic SQL from commands that change a running system. If the request is read-only, begin with checks and decision criteria. Before deleting data, restarting a server, ending a session, changing a setting or restoring data, review the [target, impact and recovery procedure](/dbms-v2/reference/ai-agent-reference/operations-checklist/). Stay within the scope of the user’s request. Remove passwords and private keys from connection strings and error logs included in questions.
