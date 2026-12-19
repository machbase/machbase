---
type: dbms
title: Corrections, deletions, and rollback
weight: 30
toc: true
description: Compare UPDATE, DELETE, and TRUNCATE by table type and decide which changes to commit and which can be reversed.
nextstep: schema-design/table-types-patterns-type-anti
aliases:
  - /dbms/data-modeling-table-design/alter-data-mutation-policy/
  - /dbms-9.0/data-modeling-table-design/alter-data-mutation-policy/
---

{{< dbms_since >}}

When handling sensor data, distinguish **correcting one observation**, **changing equipment attributes**
and **deleting expired history**. Even for the same device, these operations affect different data
and have different rollback rules.

> **Before bulk deletion** · In 9.0 Standard Edition, `TRUNCATE` on a TRANSACTION table
> commits the preceding DML and makes the deletion final. If you need rollback, use an explicit transaction on the same connection.
> Run `DELETE` and check the result before issuing [DDL that commits changes](/dbms/tables/transaction/transaction/#ddl90).

{{< dbms-path "Change procedure" "Inspect target rows" "Check recovery data" "Define the scope" "Update or delete" "Compare counts and totals" >}}

## Supported changes by table type {#supported-changes-by-table-type}

| Table type | UPDATE | DELETE | TRUNCATE |
|------------|--------|--------|----------|
| TAG | DATA correction in Standard Edition requires both tag selection and BASETIME conditions | `BEFORE`, tag/axis predicates, or all rows | X |
| LOG | X | `BEFORE`, `OLDEST`, `EXCEPT`, or all rows | O |
| TRANSACTION | O | O | O |
| VOLATILE | Primary-key predicate | Match the primary key or delete all rows | X |
| LOOKUP | WHERE required, primary key cannot be changed | General predicates or all rows | X |

LOG tables are designed to preserve ingested events without updating them. Store frequently
modified state or configuration in VOLATILE, LOOKUP, or TRANSACTION tables.

## Change scope and failure handling {#change-scope-and-failure-handling}

| Operation | Design decision |
|---|---|
| Update current settings | Key, allowed values, and concurrent-writer handling |
| Correct inaccurate measurements | Tag/time range, reason, and ROLLUP recalculation |
| Correct a LOG event | Whether to retain the original and link a correction event |
| Replace a reference key | Reference migration order and intermediate failure handling |
| Delete a time range | Retention cutoff, deletion scope, and required backups |

An explicit transaction can group DML statements on TRANSACTION tables. It does not cover changes
to LOOKUP or VOLATILE or ingestion into LOG or TAG. For example, TAG history can remain even after
a subsequent VOLATILE cache update fails. Plan how to retry or rebuild the cache. Append participation
depends on the API and table type. Check [SDK support](/dbms/connect/sdk-support-scope/).

Before changing several rows, query the count and a few examples with the same predicate. The preliminary
query does not lock any rows or guarantee that the exact set stays the same. Control the time and
range of the change if other sessions can write concurrently. Then check how many rows changed
and their resulting values.

<a id="policy-update"></a>

## UPDATE policy {#update-policy}

### TRANSACTION, VOLATILE, LOOKUP {#transaction-volatile-lookup}

- TRANSACTION tables support regular relational `UPDATE` operations and transactions.
- VOLATILE targets rows by primary key equality. In the [update example](/dbms/tables/volatile/data-input-mutation/#volatile-primary-key-update), compare assigning a new value directly with adding to the existing value.
- LOOKUP supports general predicates, but its primary-key column cannot be changed.

LOOKUP UPDATE requires a WHERE clause. Changing a LOOKUP or VOLATILE primary key requires
separate delete and insert statements. First define how to preserve the original and switch
references. If both statements must be rolled back together, consider TRANSACTION.

For supported LOOKUP conditions and expressions, see [Conditional UPDATE in LOOKUP](/dbms/sql/syntax/dml-syntax/lookup-predicate-update-syntax/).

<a id="policy-update-policy-tag-data-update"></a>
<a id="policy-update-distinction-tag-data-update-metadata"></a>
<a id="policy-update-tag-data-update-where-set-standard-only"></a>

### TAG data UPDATE {#tag-data-update}

TAG time-series data and metadata use different update syntax.

| Target | Syntax | Key restriction |
|------|------|-----------|
| Time-series data | `UPDATE tag_table SET ... WHERE ...` | Requires both tag selection and BASETIME predicates |
| Metadata | `UPDATE tag_table METADATA SET ...` | Uses TAG-specific metadata syntax |

TAG data UPDATE is supported on logical TAG tables in Standard Edition. The tag name, BASETIME
and metadata columns cannot be `SET` targets. If you have already aggregated the interval, verify
that the source is still available and check [which levels ROLLUP_REBUILD supports](/dbms/tables/rollup/rollup-rebuild/)
before recalculating.

The right-hand side of SET for TAG DATA cannot reference columns of the existing row. This rules
out a blanket increment such as `SET value = value + 1`. Calculate the corrected values first,
pass them as constants or parameters and limit the range. To preserve the history of repeated corrections,
store the old and new values and the reason in a separate history table.

See the syntax below for tag name and time predicates and value expressions.

- [TAG data UPDATE](/dbms/sql/syntax/dml-syntax/tag-data-update-syntax/)
- [TAG Data UPDATE WHERE/SET Constraints](/dbms/sql/syntax/dml-syntax/tag-data-update-where-set-constraints/)
- [TAG Metadata](/dbms/tables/tag/tag-metadata/)

LOG tables do not support `UPDATE`.

<a id="policy-delete"></a>

## DELETE policy {#delete-policy}

### TRANSACTION, VOLATILE, LOOKUP {#transaction-volatile-lookup-1}

- TRANSACTION supports deletion with general `WHERE` predicates.
- VOLATILE supports primary-key deletion or deletion of all rows without a predicate.
- LOOKUP supports general predicates or deletion of all rows without `WHERE`.

For supported LOOKUP predicates, see [Conditional DELETE in LOOKUP](/dbms/sql/syntax/dml-syntax/lookup-predicate-delete-syntax/).

### LOG {#log}

LOG uses retention-based deletion. Arbitrary `WHERE` predicates are unsupported. Choose `OLDEST`, `EXCEPT`, `BEFORE`
or deletion of all rows according to the intended scope. See [LOG data lifecycle](/dbms/tables/log/operations-lifecycle/)
for syntax and examples.

<a id="condition-tag-kv-delete-before"></a>

### TAG/KV {#tagkv}

For TAG/KV, remove older data with `BEFORE` or specify a tag name and an axis condition. The time
supplied to `BEFORE` must be in the past. See [Clean up TAG data](/dbms/tables/tag/operations-lifecycle/)
for syntax.

For recurring retention-based deletion, use a
[Retention Policy](/dbms/operations/admin/policy-data-retention/).

<a id="delete-tag-metadata"></a>
<a id="policy-delete-delete-tag-metadata"></a>

### TAG metadata {#tag-metadata}

To delete TAG metadata, use `DELETE FROM table_name METADATA`. If even one selected tag still has
data, the entire statement fails.

For detailed conditions, see [TAG Metadata](/dbms/tables/tag/tag-metadata/).

<a id="policy-truncate"></a>

## TRUNCATE policy {#truncate-policy}

{{< dbms_version_status "changed" "v9.0.0" >}}

Consider **deleting two rows and rolling back** in a TRANSACTION table. In 8.7, running `TRUNCATE`
in a transaction leaves 0 rows immediately afterward and 2 after `ROLLBACK`. In 9.0, the same sequence
yields 0 rows both times. See [Compare DELETE and TRUNCATE](/dbms/tables/transaction/transaction/#ddl-lab)
and the [migration guide](/dbms/reference/support-scope-constraints/compatibility-version/#upgrade90).

`TRUNCATE TABLE` is supported only for LOG and TRANSACTION. It removes all rows while
retaining the schema and index definitions.

| Item | TRUNCATE | DELETE |
|------|----------|--------|
| Target | Entire table | All rows or selected rows, depending on type |
| `WHERE` | Not allowed | Allowed within the supported scope |
| TRANSACTION rollback · 8.7 | Yes | Yes |
| TRANSACTION rollback · 9.0 | No. Deletion is committed. | Possible until commit |

Before deletion, check backups and reingestion paths. For TAG, use supported `BEFORE` or
tag/axis predicates. To clear VOLATILE or LOOKUP, use `DELETE` without predicates.

A TRANSACTION `ROLLBACK` cannot restore deleted LOG data. A later ROLLBACK also cannot undo changes
that already committed. Deletion and the release of physical disk space can occur at different
times. Check storage usage and the table’s cleanup status.
