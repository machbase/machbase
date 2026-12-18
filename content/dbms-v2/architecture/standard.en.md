---
type: dbms-v2
toc: true
title: Ingestion and queries on a single server
weight: 10
description: See how SQL, continuous ingestion, and administrative requests share resources on one on-site instance.
nextstep: architecture/storage
---

{{< dbms_since >}}

{{< v2-figure "standard" >}}

## Follow one reading {#follow-one-reading}

1. The collector records the device ID, measurement time, and value in the agreed unit.
2. Try INSERT for one row. For continuous ingestion, consider [SDK Append](/dbms-v2/connect/data-input-load-export/).
3. The server checks session privileges and the schema. Log transmission failures separately from target column format errors.
4. Use [the TAG name and time](/dbms-v2/tables/tag/) to find the interval of interest. For long-term statistics, choose raw data or aggregates according to the question.

## What happens when you run SELECT? {#what-happens-when-you-run-select}

{{< v2-path "Query processing" "Parse SQL" "Check objects, privileges, and types" "Choose a plan" "Filter and aggregate" "Return results" >}}

For a slow query, compare the number of rows returned with the range scanned. An average may return one row after reading the entire interval. [Inspect the plan](/dbms-v2/operations/tuning/performance-query-tuning/) to narrow the input and identify extra work caused by sorting or joining.

## What does the DBMS handle? {#what-does-the-dbms-handle}

| Capability | Responsible component |
|---|---|
| Table storage, SQL, and access control | Machbase DBMS |
| Device protocol conversion and retries | On-site collector or ingestion application |
| Browser-based SQL and dashboards | [Machbase Neo](/neo/) |
| Send aggregates to other sites | Application and [file exports](/dbms-v2/files/export/) |

When a single server is under load, compare ingestion volume, concurrent queries, and backup times on the same timeline. When [choosing an edition](/dbms-v2/concepts/concepts-edition/), decide what to distribute and what to keep on one server.
