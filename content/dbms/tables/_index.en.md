---
type: dbms
title: Tables
weight: 60
toc: true
description: Readings from a single motor may need different retention and update rules. Start by defining what each row represents.
---

A **table** organizes records of the same kind into rows and columns. Each **row** below
represents one measurement. Each **column** holds one attribute of that measurement, such as the
motor name, time or temperature in degrees Celsius.

| NAME | TIME | TEMP_C |
|---|---|---:|
| MOTOR-01 | 10:00:00 | 35.2 |
| MOTOR-01 | 10:00:01 | 35.5 |
| MOTOR-02 | 10:00:01 | 41.3 |

A **data type** determines what a column can hold. Store names as text and temperatures as
numbers so you can average them. A **key** helps locate records or match rows across tables.
Here, name alone cannot distinguish the first two rows, and time alone cannot distinguish the
last two.

Information that describes a reading, such as the motor’s location, is **metadata**. Machbase
offers different table types because measurements accumulate while a location or current status
may change in place.

## History or current state? {#history-or-current-state}

{{< dbms-path "Choose a table" "Meaning of one row" "Unique key and time" "Updates and deletes" "What survives restart" >}}

| What to store | Table type | First design decision |
|---|---|---|
| Temperature and vibration readings every second | [TAG](/dbms/tables/tag/) | Name, time or distance axis, value and unit |
| Readings identified by numeric key and time | KEYVALUE (KV) | Numeric source ID and timestamp |
| Failures, alarms and service logs | [LOG](/dbms/tables/log/) | Separate columns for event and arrival times |
| Work orders and inventory of parts used | [TRANSACTION](/dbms/tables/transaction/) | Changes to commit together, primary key (PK) and UNIQUE constraints |
| Model and manufacturer by equipment ID | [LOOKUP](/dbms/tables/lookup/) | Reference data keys and update frequency |
| Current state that can be reconstructed by rereading the source | [VOLATILE](/dbms/tables/volatile/) | Sources and order of recovery after a restart |

If you repeatedly calculate the same hourly statistics from measurement history, also consider [TAG ROLLUP](/dbms/tables/rollup/).
Choose the aggregation interval and retention period first, then check how corrected values reach
the statistics.

## What happens if you use one table for everything? {#what-happens-if-you-use-one-table-for-everything}

A plant has 100 motors, each with a model name. If you record one temperature per motor per second,
do you need to store the model name 100 times every second? You can keep models in LOOKUP, readings
in TAG and join them by key for reports by model. If you need the exact model in use at the time
of each reading, maintain the model history and effective times separately.

[Schema design](/dbms/schema-design/) · [Compare table features](/dbms/reference/support-scope-constraints/table-types-type/)
· [Use cases](/dbms/cookbook/)

## Before changing existing data {#before-changing-existing-data}

- Decide whether to correct a historical row or append a new record.
- Identify whether the change concerns a TAG measurement or its metadata.
- Restart requirements and rollback support vary by table type. See [Change strategies](/dbms/schema-design/alter-data-mutation-policy/).
