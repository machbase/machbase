---
type: dbms
title: Delete matching rows from a LOOKUP table
weight: 40
toc: true
description: Count the rows that match device status, update date, or JSON properties before deleting them, then verify the result.
aliases:
  - /dbms/reference/sql/syntax/dml-syntax/lookup-predicate-delete-syntax/
  - /dbms-9.0/reference/sql/syntax/dml-syntax/lookup-predicate-delete-syntax/
---

{{< dbms_since "v8.7.0" >}}

To remove only devices whose registrations have expired, use `WHERE status = 'EXPIRED'`. You can filter on ordinary columns or JSON values without knowing the primary key. The statement deletes all matching rows at once.

<a id="syntax"></a>

## Syntax {#syntax-2}

```text
DELETE FROM table_name [ WHERE predicate ];
```

> **Full-table deletion** Omitting `WHERE` removes every row.
> A `ROLLBACK` on TRANSACTION tables cannot undo changes to LOOKUP tables.
> First confirm that you have a recovery copy and [count the rows to be deleted](#operational-considerations).

## Supported predicate examples {#supported-predicate-examples}

Assume `device_lookup` has columns for status as text, update time, score, and JSON properties. Run each example independently. The second uses `OR`, so a row is deleted if the date or score condition matches.

```sql
-- Ordinary column predicate
DELETE FROM device_lookup
WHERE status = 'EXPIRED';

-- Date and range predicates
DELETE FROM device_lookup
WHERE updated_at < TO_DATE('2026-01-01 00:00:00')
   OR score < 10;

-- JSON path predicates
DELETE FROM device_lookup
WHERE meta->'$.region' = 'kr'
  AND JSON_EXTRACT_INTEGER(meta, '$.level') < 2;
```

## Supported predicates {#supported-predicates}

| Predicate | Supported |
|------|:---:|
| `pk_col = value` | O |
| `non_pk_col = value` | O |
| `<`, `<=`, `>`, `>=`, `<>` | O |
| `BETWEEN` | O |
| `IN`, `NOT IN` | O |
| `LIKE`, `NOT LIKE` | O |
| `AND`, `OR`, `NOT` | O |
| `IS NULL`, `IS NOT NULL` | O |
| `TO_DATE(...)` date predicates | O |
| JSON `->`, `JSON_EXTRACT_*`, `JSON_IS_VALID` | O |
| Delete all rows without WHERE | O |

## Operational considerations {#operational-considerations}

1. Check that the number of `EXPIRED` rows in `device_lookup` matches the expected number of registrations to retire.

```sql
SELECT COUNT(*)
FROM device_lookup
WHERE status = 'EXPIRED';
```

2. If you find more rows than expected or zero rows, check the filter again. Run the delete separately only after verifying the scope.

```sql
DELETE FROM device_lookup
WHERE status = 'EXPIRED';
```

3. Repeat the first query. Without concurrent changes, the number of deleted rows should equal the original count and the remaining count should be zero. If they differ, check whether another application changed a status or added a registration.

Try the [step-by-step exercise from table creation through conditional updates and deletes](/dbms/tables/lookup/predicate-update-delete/).

## Related documentation {#related-documentation}

- [Conditional LOOKUP updates](/dbms/sql/syntax/dml-syntax/lookup-predicate-update-syntax/)
- [LOOKUP SQL/JSON Support Matrix](/dbms/reference/support-scope-constraints/lookup-sql-json/)
