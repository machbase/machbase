---
type: dbms
title: WHERE and SET restrictions on TAG updates
weight: 20
toc: true
description: When an update fails, check the target column's role, the tag selector, the time condition, and the expression on the right of SET.
aliases:
  - /dbms/reference/sql/syntax/dml-syntax/tag-data-update-where-set-constraints/
  - /dbms-9.0/reference/sql/syntax/dml-syntax/tag-data-update-where-set-constraints/
---

{{< dbms_since >}}

When a correction fails, first use `DESC sensor_tag;` to identify each column's role. Then check the [values to change](#set-restrictions) and the [rows to change](#where-restrictions) separately. Even if you can query a range with `SELECT`, `UPDATE` accepts a narrower set of conditions.

{{< dbms_since "v8.7.0" >}} Available since Machbase 8.7.0

## SET restrictions {#set-restrictions}

| Column role | SET allowed | Description |
|-----------|:------------:|------|
| Data column | O | `value` and additional numeric or string columns |
| `SUMMARIZED` data columns | O | Changes the source only. Recompute existing rollups separately. |
| BASETIME column | X | You cannot change the time axis column. |
| PRIMARY KEY column (`name`) | X | The tag name cannot be changed. |
| Metadata column | X | Use a separate `UPDATE ... METADATA` statement. |
| Hidden or system column | X | Internal columns cannot be targets of SET. |

SET expressions can use constants, bind variables, arithmetic and string expressions independent of existing row columns, `CASE`, allowed conversion functions, and NULL. The right side of `SET` excludes references to existing row columns, subqueries, and aggregates.

For example, `SET value = value + 1` is rejected because it reads the old value. Calculate the replacement first, then bind it or specify it as in `SET value = 21`. If several rows have the same tag and time, they all receive that value. Check the target count first.

## WHERE restrictions {#where-restrictions}

```text
UPDATE table_name
   SET col = expr
 WHERE name = 'tag-name'
   AND time >= TO_DATE('2026-07-01', 'YYYY-MM-DD');
```

| WHERE predicate | Supported |
|-----------|:---------:|
| `name = '...'` | O |
| `name = ?`, `name = :tag_name` | O |
| `? = name`, `:tag_name = name` | O |
| `name IN ('...', '...')` | O |
| `name LIKE '...'` | O |
| `time = t1` | O |
| `time = ?`, `time = :base_time` | O |
| `? = time`, `:base_time = time` | O |
| `time BETWEEN t1 AND t2` | O |
| `time >= t1 AND time < t2` | O |
| `time >= ? AND time < ?` | O |
| One-sided time predicate | O |
| Data-column predicate | O |
| No tag selector | X |
| No time predicate | X |
| `OR` predicate | X |
| `IN (SELECT ...)` | X |
| Expressions that wrap a tag or time-axis column in a function or operation | X |

Use bind parameters only for predicate values. Markers cannot replace the tag name or BASETIME column identifiers. Both tag and time conditions remain mandatory when binding. Re-executing a prepared statement selects rows using the new values. If nothing matches, the call succeeds with `0` affected rows.

For NAME/TIME parameter metadata and SDK APIs, see
[Bind Parameters in TAG Data UPDATE](/dbms/sql/syntax/dml-syntax/tag-data-update-syntax/#tag-data-update-predicate-bind) and
[Named Bind Parameters](/dbms/sql/syntax/named-bind-parameter-syntax/).

## Metadata UPDATE {#metadata-update}

```text
UPDATE table_name METADATA
   SET meta_col = value
 WHERE condition;
```

A metadata UPDATE changes tag attributes. Changing a tag's installation site requires no time condition.

## Checking column roles {#checking-column-roles}

Use `DESC` to inspect column attributes.

```sql
DESC sensor_tag;
```

You can also query the column's `FLAG` in the system catalog. Use the following query when only one table is named `SENSOR_TAG`. If several tables share the name, check their databases and owners first.

```sql
SELECT NAME, TYPE, FLAG
  FROM M$SYS_COLUMNS
 WHERE TABLE_ID = (
     SELECT ID FROM M$SYS_TABLES WHERE NAME = 'SENSOR_TAG'
 );
```

| FLAG value | Meaning |
|---------|------|
| 134217728 | Tag Name |
| 16777216 | Base Time / Base Distance |
| 33554432 | Summarized |
| 67108864 | Metadata |

## Error examples {#error-examples}

The following three statements deliberately trigger errors. Use the corrections below according to the intended change.

| Problem | How to fix it |
|---|---|
| Assign to the timestamp in `SET` | Use time to locate rows and put only the data columns to change in `SET` |
| Specify only the tag condition | Add an instant or both time boundaries using `AND` |
| Combine two tags with `OR` | Group them with `name IN ('TEMP-01','TEMP-02')` and add a time condition |

```sql
-- Error: BASETIME column used as a SET target
UPDATE sensor_tag
   SET time = TO_DATE('2026-07-01', 'YYYY-MM-DD')
 WHERE name = 'TEMP-01'
   AND time >= TO_DATE('2026-07-01', 'YYYY-MM-DD');

-- Error: missing time predicate
UPDATE sensor_tag
   SET value = 0.0
 WHERE name = 'TEMP-01';

-- Error: OR predicate
UPDATE sensor_tag
   SET value = 0.0
 WHERE name = 'TEMP-01'
    OR name = 'TEMP-02';
```

## Related documentation {#related-documentation}

- [Example of correcting TAG readings](/dbms/sql/syntax/dml-syntax/tag-data-update-syntax/)
- [Named Bind Parameter](/dbms/sql/syntax/named-bind-parameter-syntax/)
- [ROLLUP_REBUILD syntax](/dbms/sql/syntax/rollup-rebuild-syntax/)
