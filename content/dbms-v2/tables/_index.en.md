---
type: dbms-v2
title: Tables
weight: 60
toc: true
description: Readings from a single motor may need different retention and update rules. Start by defining what each row represents.
---

## History or current state? {#history-or-current-state}

{{< v2-path "Choose a table" "Meaning of one row" "Unique key and time" "Updates and deletes" "What survives restart" >}}

| What to store | Table type | First design decision |
|---|---|---|
| Temperature and vibration readings every second | [TAG](/dbms-v2/tables/tag/) | Name, time or distance axis, value and unit |
| Failures, alarms and service logs | [LOG](/dbms-v2/tables/log/) | Separate columns for event and arrival times |
| Work orders and inventory of parts used | [TRANSACTION](/dbms-v2/tables/transaction/) | Changes to commit together, primary key (PK) and UNIQUE constraints |
| Model and manufacturer by equipment ID | [LOOKUP](/dbms-v2/tables/lookup/) | Reference data keys and update frequency |
| Current state that can be reconstructed by rereading the source | [VOLATILE](/dbms-v2/tables/volatile/) | Sources and order of recovery after a restart |

If you repeatedly calculate the same hourly statistics from measurement history, also consider [TAG ROLLUP](/dbms-v2/tables/rollup/).
Choose the aggregation interval and retention period first, then check how corrected values reach
the statistics.

## What happens if you use one table for everything? {#what-happens-if-you-use-one-table-for-everything}

A plant has 100 motors, each with a model name. If you record one temperature per motor per second,
do you need to store the model name 100 times every second? You can keep models in LOOKUP, readings
in TAG and join them by key for reports by model. If you need the exact model in use at the time
of each reading, maintain the model history and effective times separately.

[Schema design](/dbms-v2/schema-design/) · [Compare table features](/dbms-v2/reference/support-scope-constraints/table-types-type/)
· [Use cases](/dbms-v2/cookbook/)

## Before changing existing data {#before-changing-existing-data}

- Decide whether to correct a historical row or append a new record.
- Identify whether the change concerns a TAG measurement or its metadata.
- Restart requirements and rollback support vary by table type. See [Change strategies](/dbms-v2/schema-design/alter-data-mutation-policy/).
