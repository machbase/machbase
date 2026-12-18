---
type: dbms-v2
title: "JSON queries and updates in LOOKUP tables"
weight: 50
toc: true
original: /dbms/reference/support-scope-constraints/lookup-sql-json/
description: "Check how to select rows and extract values by path when reading or changing reference data."
---

{{< dbms_since >}}

Suppose you look up each thermometer by `sensor_id` and store its alarm settings in `config JSON`. The **key for selecting the row** and the **path for finding a value in the document** serve different purposes.

| Item to check | Choice |
|---|---|
| Settings for a single thermometer, TEMP-01 | Use the ordinary column `sensor_id` as the primary key. |
| The alarm level in the configuration is at least 3. | Compare numerically with `JSON_EXTRACT_INTEGER(config, '$.level') >= 3`. |
| Often find devices with the same alarm level | Store the level in a separate numeric column and consider a [regular index](/dbms-v2/tables/lookup/json-column-query/#lookup-json-design-criteria). |
| Roll back a series of configuration changes together | Consider a [TRANSACTION table](/dbms-v2/reference/support-scope-constraints/rdb/). |

In the [LOOKUP JSON exercise](/dbms-v2/tables/lookup/json-column-query/), `TEMP-01` has level 3 and an upper limit of 90.0. You can extract a value from the document, but the path itself cannot serve as a primary key or a path-specific index.

## Feature support {#feature-support}

| Feature | Support | Notes |
|------|:---:|------|
| **Basic CRUD** | | |
| INSERT | O | Ordinary INSERT |
| SELECT | O | Primary key (PK) predicates and general search conditions are both supported. |
| UPDATE (PK predicate) | O | Find the target row directly by primary key. |
| DELETE (PK predicate) | O | Find the target row directly by primary key. |
| UPDATE (general predicate) | O | From 8.7. Collect matching primary keys and update all matching rows. |
| DELETE (general predicate) | O | From 8.7. Collect matching primary keys and delete all matching rows. |
| **JSON Features** | | |
| JSON columns | O | Create, store, query, and update ordinary columns |
| JSON path query (`$.key`) | O | Supports `->`, `JSON_EXTRACT_*`, `JSON_TYPEOF`, and `JSON_IS_VALID` |
| JSON PK | X | JSON columns cannot be primary keys |
| JSON path index | X | Separate JSON path indexes are not supported |
| **Other Features** | | |
| Explicit transactions (`BEGIN`/`COMMIT`/`ROLLBACK`) | X | Each DML statement takes effect independently. Multiple statements cannot be rolled back together. |
| Prepared Statement | O | Parameter binding for primary key and general predicates |
| Append API | △ | Depends on SDK support for LOOKUP and the [duplicate key setting](/dbms-v2/tables/lookup/data-input-mutation/#duplicate-key-handling). |


## Missing path or empty value? {#missing-path-or-empty-value}

If the alarm level is missing from this device’s settings, check `config IS NULL` first. If the document exists, use the result of `JSON_TYPEOF(config, '$.level')` to distinguish the cases below.

| Setting | Interpretation | Result |
|---|---|---|
| SQL NULL | No configuration document | `config IS NULL` is true. |
| `{"unit":"celsius"}` | No level path in the document | The string `None` |
| `{"level":null}` | The path exists and contains JSON null. | The string `Null` |

If the level was explicitly set to 0, you can read the number 0. Check the return rules in [JSON paths and operators](/dbms-v2/sql/functions/operators-json/) before supplying defaults for missing settings.

<a id="checks-before-changing-values-ref"></a>

## Checks before changing values {#checks-before-changing-values}

`UPDATE` requires `WHERE`. Omitting `WHERE` from `DELETE` deletes every row. A general condition can match multiple devices. [Check the count with the same condition](/dbms-v2/tables/lookup/predicate-update-delete/) before making the change, then query the target keys and new values again. See [DML](/dbms-v2/sql/syntax/dml-syntax/) for syntax.
