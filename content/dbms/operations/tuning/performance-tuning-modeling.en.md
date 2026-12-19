---
type: dbms
title: "Review schemas for ingestion and queries"
weight: 20
toc: true
description: "Use real queries to decide how to separate measurements collected every second from equipment details that change once a month."
aliases:
  - /dbms/performance-tuning/performance-tuning-modeling/
  - /dbms-9.0/performance-tuning/performance-tuning-modeling/
---

{{< dbms_since >}}

Recording a device ID, location, temperature and timestamp for every measurement repeats the same location across many rows. If your dashboard needs only the current location, you can store it separately in TAG metadata or a reference table. If reports need **the location at the time of measurement**, preserve the location history too. Before changing the schema, decide which value each query must return.

<a id="table-types-selection-schema-type-tuning"></a>

<a id="choose-a-table-type-ref"></a>

## Choose a table type {#choose-a-table-type}

| Data | Consider first |
|--------|-----------|
| Time series centered on names, timestamps, and numeric values | TAG |
| Append-oriented events and logs | LOG |
| Relational changes and transactions | TRANSACTION |
| Small persistent reference datasets | LOOKUP |
| Rebuildable in-memory caches | VOLATILE |

Check your update, retention and restart requirements in the [Table selection guide](/dbms/schema-design/).

<a id="schema-design-criteria-ref"></a>

## Schema design criteria {#schema-design-criteria}

- Include only columns needed for queries and ingestion.
- Set string lengths based on observed maxima and possible growth.
- Use the appropriate SQL types for timestamps, numbers, and IP addresses instead of strings.
- Store relatively stable tag attributes in TAG metadata.
- Decide whether to allow NULL and which defaults to use based on the meaning of each field.
- Compare the lifecycle and mutability of natural and surrogate relational keys.

Do not apply a uniform spare-capacity ratio to string lengths. Measure current distributions, limits, and truncation impact, and prepare a schema change procedure.

<a id="indexes-and-aggregates-ref"></a>

## Indexes and aggregates {#indexes-and-aggregates}

Choose index candidates from query predicates and join keys. When adding an index, measure ingestion latency, storage, and memory as well as read improvements. Consider ROLLUP for repeated TAG time aggregates, and avoid creating aggregation intervals that are rarely queried.

## Validation procedure {#validation-procedure}

Choose a representative device and define three baseline queries for it. Retrieve **the most recent reading**, calculate **the total for the past day** and **join the readings to the maintenance history**. If each factory numbers devices independently, match both factory and device. If results mix [devices with the same name in different factories](/dbms/query/joins/interpolate/#factory-device), check the data model first.

1. Prepare representative data and queries.
2. Measure a baseline with the chosen table type and a minimal schema.
3. Add one index or one ROLLUP.
4. Remeasure reads, writes, memory, and storage.
5. Remove structures that are not worth maintaining.

Before switching the production table, record [what to compare before and after the schema change](/dbms/operations/admin/checklist-schema-alter/).
