---
type: dbms
title: Schema design
weight: 50
toc: true
description: Define what each row represents, then choose keys, axes, update policies, and recovery steps.
nextstep: schema-design/table-types-selection-type
aliases:
  - /dbms/data-modeling-table-design/
  - /dbms-9.0/data-modeling-table-design/
---

{{< dbms_since >}}

A **schema** defines how data is divided into tables, which columns and types each row contains,
and which keys connect the tables. Start by describing in one sentence what a row represents.

If most queries ask for the last hour of readings from one sensor, its ID and the time range
define the search. A table type and index suited to those conditions can reduce how much data
the server reads.

Motor 7 in plant 1 reached 92°C. The latest value may be enough to display today’s operating status,
but investigating a shutdown also requires the **measurement history** leading up to that reading.
If the motor moved, you need to distinguish its location at measurement time from its current location.

{{< dbms-path "Design equipment records" "Meaning of one row" "ID and time" "Changes and retention" "Verify query results" >}}

{{< dbms-cards >}}
schema-design/table-types-selection-type|Where should the data go?|Assign readings, alarms, maintenance, codes, and display state to five table types
schema-design/schema-objects-definition|Which keys and columns do I need?|Set the time reference, types, NULL semantics, and constraints. Choose indexes and views
schema-design/alter-data-mutation-policy|How do I fix an error?|Check what to correct, delete, or reinsert and where a rollback stops
schema-design/patterns-modeling|What does a model look like?|Apply SQL to metering, pipe inspection, work status, and alarms
{{< /dbms-cards >}}

For an introduction to table roles, see [Data model concepts](/dbms/concepts/concepts/).
To check an existing schema by symptom, see [Design pitfalls](/dbms/schema-design/table-types-patterns-type-anti/).

Trades can share a timestamp and need a sequence number. Repeated motions need cycle and step IDs.
Compare keys and time columns in the sample schemas.

{{< sector-links "load" >}}

## Start with the data {#start-with-the-data}

Before naming the table, write down what one row means. A reading from one sensor, a change in
equipment status and the current installation details for one device represent different units
of data. Even on the same machine, these records serve different purposes.

Answer the following questions to choose a table type.

| Design question | Decision to make |
|---|---|
| What does one row represent? | Whether you store measurements, events, current state or reference data |
| How is its subject identified? | Tag names, business keys, and duplicate-ingestion identifiers |
| What does the time or axis mean? | Measurement time, receipt time, or distance/position |
| How are values interpreted? | Units, type ranges, precision, NULL, and missing observations |
| What changes are needed? | Appends, historical corrections, key changes, and deletion boundaries |
| Which queries run most often? | Tag/time ranges, predicate searches, key lookups, aggregates, and joins |
| How long must I retain the data? | Retention of raw data, aggregates and reference data history, and recovery after restart |
| What can be undone after failure? | Table/API transaction scope, retries, and reconstruction |

Data size or input frequency alone does not determine the table type. Check that values grouped
in a row describe the same observation or event, and design common identifiers for records that
must be joined. Having a join key does not mean the DBMS automatically enforces every business
relationship. Check the constraints supported by the selected table type.

<a id="schema-design-review-ref"></a>

## Schema design review {#schema-design-review}

| Decision | Document | Desired outcome |
|---|---|---|
| Table type | [Choose a table type](/dbms/schema-design/table-types-selection-type/) | How each dataset grows and whether it survives a restart |
| Schema | [Tables and columns](/dbms/schema-design/schema-objects-definition/) | Key scope, types, units, defaults, indexes and views |
| Correction | [Change policy](/dbms/schema-design/alter-data-mutation-policy/) | Columns to modify, rows to delete and recovery after failure |
| Predeployment checks | [Design pitfalls](/dbms/schema-design/table-types-patterns-type-anti/) | Preventing key collisions, incorrect aggregates and data loss |
| Deployment | [Modeling patterns](/dbms/schema-design/patterns-modeling/) | Who writes the data and the order of collection, joins and cleanup |

## An equipment-monitoring example {#an-equipment-monitoring-example}

For the same motor, model per-second measurements separately from values for which you need only
the latest record per machine. If another plant has a motor 7, `7` alone cannot identify it. You
could use a tag name such as `P1.M07.TEMP` and manage the tag-to-equipment mapping in a reference table.

| Data | What one row represents | Storage role to consider |
|---|---|---|
| Temperature history | One sensor reading at a particular time | TAG for queries and aggregates by tag and time range |
| Alarm history | An alarm at a particular time | LOG for append-oriented events |
| Equipment reference data | Name, location and limits for one device | LOOKUP, or TRANSACTION when multiple changes belong in one transaction |
| Maintenance job | One job ID and the parts used | TRANSACTION in Standard Edition to commit multiple changes together |
| Current state for display | Latest state that can be recomputed | VOLATILE when a source and a rebuild procedure exist |

A different design can suit events containing several measurements or datasets with different correction
and retention requirements. For TRANSACTION, check Standard Edition support too.

Joining temperature history to the latest equipment details associates all readings with the current
location and name. To retain the location or limits at measurement time, store them with the source
row or maintain a history of reference data changes. If you update a current-state cache too, plan
how to rebuild it after a failure. Do not assume the source insert and cache update share a transaction.

## Validate the design with a small dataset {#validate-the-design-with-a-small-dataset}

Before scaling up, use representative records and common queries to check the design.

1. Insert normal values together with NULLs, missing observations, boundary values, and duplicate
   or late-arriving records.
2. Check that raw queries and aggregates use the same time basis, units, and NULL policy.
3. Compare results after corrections, deletion, and reingestion, including effects on related
   rows and aggregates.
4. Distinguish data that must survive restart from state that must be recreated, and verify the
   recovery sequence.
5. Increase ingestion rate, query range, and concurrency while measuring throughput, latency,
   and storage.

Design for input failures, applications using old schemas, and restart recovery alongside the
normal workflow. Before evolving a schema, inspect existing data and dependencies in views,
ROLLUPs, and clients. When needed, migrate to a new table, validate it, and then switch over.

For implementation, continue to [table exercises](/dbms/tables/) and [application development and integration](/dbms/connect/).
For measurement, see [performance tuning](/dbms/operations/tuning/).
