---
type: dbms
title: Correct measurements in a TAG table
weight: 10
toc: true
description: Select the original rows by tag and time range. Distinguish a data correction from a metadata update or a rollup rebuild.
aliases:
  - /dbms/reference/sql/syntax/dml-syntax/tag-data-update-syntax/
  - /dbms-9.0/reference/sql/syntax/dml-syntax/tag-data-update-syntax/
---

{{< dbms_since >}}

Modify TAG time-series data with ordinary `UPDATE`. There is no separate `UPDATE TAG TABLE` keyword sequence.

{{< dbms_since "v8.7.0" >}} Available since Machbase 8.7.0

Run these statements against a user-created TAG table in Standard Edition. First identify the column that holds the value you need to change.

| Value to change | Syntax to use |
|---|---|
| Incorrect temperature or status code at a specific time | Use tag and time conditions in `UPDATE ... SET ... WHERE` |
| Sensor location or person responsible | Use a tag condition with [UPDATE ... METADATA](#metadata-update) |
| Existing minute or hour aggregates | Correct the source and run [ROLLUP_REBUILD](/dbms/sql/syntax/rollup-rebuild-syntax/) |

<a id="syntax"></a>

## Syntax {#syntax-2}

```text
UPDATE table_name
   SET data_column = expression [, data_column = expression ...]
 WHERE tag_selector
   AND time_condition
   [AND data_predicate ...];
```

`tag_selector` supports `name = ...`, `name IN (...)`, and `name LIKE ...` predicates. `time_condition`
supports BASETIME equality, `BETWEEN`, and bounded or one-sided ranges.

<a id="examples"></a>

## Examples {#examples-2}

In `sensor_tag`, the name and timestamp columns are `name` and `time`. The columns `value` and `status` are numeric, while `note` and `grade` hold strings. Run each statement separately. If you need sample data, start with [Find and correct bad readings](/dbms/tables/tag/tag-data-update-correction/).

An error while correcting several tags may leave some changes in place. Save the original values. Query the same range afterward and retry only the outstanding changes.

### Single tag and time range {#single-tag-and-time-range}

Select all of July 1, including the start and excluding midnight of the following day. If `TEMP-01` has several rows on that day, every matching row gets `value=110` and `status=1`.

```sql
UPDATE sensor_tag
   SET value = 110,
       status = 1
 WHERE name = 'TEMP-01'
   AND time >= TO_DATE('2026-07-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS')
   AND time <  TO_DATE('2026-07-02 00:00:00', 'YYYY-MM-DD HH24:MI:SS');
```

### Multiple tags {#multiple-tags}

`BETWEEN` includes both endpoints. The next example includes **exactly** 23:59:59. To include the remaining fractions of that second, use an upper bound strictly before the following midnight as above.

```sql
UPDATE sensor_tag
   SET note = 'corrected'
 WHERE name IN ('TEMP-01', 'TEMP-02')
   AND time BETWEEN TO_DATE('2026-07-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS')
                AND TO_DATE('2026-07-01 23:59:59', 'YYYY-MM-DD HH24:MI:SS');
```

### LIKE and data-column predicates {#like-and-data-column-predicates}

```sql
UPDATE sensor_tag
   SET status = 7
 WHERE name LIKE 'TEMP-%'
   AND time >= TO_DATE('2026-07-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS')
   AND value > 100;
```

### CASE expressions {#case-expressions}

Only expressions independent of existing row values are allowed. The constant condition below is always true, so every selected row's `grade` becomes `HIGH`. To evaluate a condition such as `WHEN value > 100`, move it into `WHERE` and select the appropriate rows first, as in the previous example.

```sql
UPDATE sensor_tag
   SET grade = CASE
                 WHEN 1 = 1 THEN 'HIGH'
                 ELSE 'LOW'
               END
 WHERE name = 'TEMP-01'
   AND time >= TO_DATE('2026-07-01', 'YYYY-MM-DD');
```

<a id="tag-data-update-predicate-bind"></a>

### Bind parameters in NAME and TIME predicates {#bind-parameters-in-name-and-time-predicates}

In the `WHERE` clause, you can use a positional marker `?` or a named marker `:name` for tag names and BASETIME predicate values. Use one marker style per SQL statement.

Positional markers bind SET values, tag names, and reference times in SQL occurrence order.

```sql
UPDATE sensor_tag
   SET value = ?,
       status = ?,
       note = ?
 WHERE name = ?
   AND time = ?;
```

Named markers allow SDK name-based APIs to supply values independently of SQL order.

```sql
UPDATE sensor_tag
   SET value = :value,
       status = :status,
       note = :note
 WHERE name = :name
   AND time = :time;
```

Reexecuting the same prepared statement selects targets using newly bound SET, NAME, and TIME
values. NAME parameters retain `VARCHAR` metadata and TIME parameters `DATETIME` metadata. No matching
rows returns `0` affected rows without an error.

Reversed equality with the column on the right, such as `? = name`, `:name = name`, `? = time`, or `:time = time`, is also supported. Prefer columns on the left for readability. Markers can also replace values
in existing supported BASETIME range predicates.

For SDK name-based APIs and ordinal rules, see [Named Bind Parameters](/dbms/sql/syntax/named-bind-parameter-syntax/).

<a id="metadata-update"></a>

## Change tag attributes {#change-tag-attributes}

TAG metadata columns are not SET targets for TAG data UPDATE. Modify metadata with `UPDATE ... METADATA`.

```sql
UPDATE sensor_tag METADATA
   SET location = 'zone-2',
       owner = 'ops'
 WHERE name = 'TEMP-01';
```

<a id="restrictions"></a>

## Update scope and limitations {#update-scope-and-limitations}

- The WHERE clause needs one tag selector and at least one BASETIME condition. Use `name =`, `name IN (...)`, or `name LIKE ...` with equality, BETWEEN, or a one-sided or two-sided time range. Add data column conditions with `AND`.
- You cannot select rows for UPDATE using `OR`, subqueries, aggregates, or functions that wrap the tag or time column.
- A data UPDATE cannot assign to `name` (PRIMARY KEY), `time` (BASETIME), metadata columns, or hidden or system columns in SET.
- The right side of SET accepts constants, bind variables, functions and operations independent of existing row columns, `CASE`, and NULL. An expression such as `value = value + 1` that references the existing row is invalid.
- Bind parameters supply values only. They leave the restrictions on tag selection, BASETIME predicates, and SET target columns unchanged.
- UPDATE does not automatically correct stored rollup results. Rebuild the affected intervals with `ROLLUP_REBUILD` before querying the rollup.

<a id="related"></a>

## Related documentation {#related-documentation}

- [WHERE and SET restrictions for TAG updates](/dbms/sql/syntax/dml-syntax/tag-data-update-where-set-constraints/)
- [Named Bind Parameter](/dbms/sql/syntax/named-bind-parameter-syntax/)
- [ROLLUP_REBUILD syntax](/dbms/sql/syntax/rollup-rebuild-syntax/)
