---
type: dbms
title: Update matching rows in a LOOKUP table
weight: 30
toc: true
description: Combine WHERE and SET to update device status by site, add to a score, or modify a JSON property.
aliases:
  - /dbms/reference/sql/syntax/dml-syntax/lookup-predicate-update-syntax/
  - /dbms-9.0/reference/sql/syntax/dml-syntax/lookup-predicate-update-syntax/
---

{{< dbms_since "v8.7.0" >}}

Update devices at the same site together. A primary key condition in `WHERE` selects one row. A general predicate updates all rows that match.

<a id="syntax"></a>

## Syntax {#syntax-2}

```text
UPDATE table_name
   SET column_name = expression [, column_name = expression ...]
 WHERE predicate;
```

A LOOKUP `UPDATE` requires `WHERE`. Omitting it raises `ERR-02190`. If you see this error, check for a missing condition and confirm the table type. Since 8.7.0, LOOKUP tables allow conditions on columns other than the primary key.

## Supported predicate examples {#supported-predicate-examples}

Assume `device_lookup` has site, status, score, note, and JSON property columns. The first example updates only standby devices in Seoul. It leaves standby devices at other sites and running devices in Seoul unchanged.

```sql
-- Ordinary column predicate
UPDATE device_lookup
SET status = 'ACTIVE'
WHERE site = 'SEOUL' AND status = 'READY';

-- Range and string predicates
UPDATE device_lookup
SET score = score + 10
WHERE score BETWEEN 10 AND 80
  AND note LIKE 'sensor-%';

-- JSON path predicates
UPDATE device_lookup
SET meta = JSON_SET(meta, '$.state', 'active')
WHERE meta->'$.region' = 'kr'
  AND JSON_EXTRACT_INTEGER(meta, '$.level') >= 3;
```

The right side of `SET` can use current row values. This example adds 1 to existing scores in groups A and B. Running it again adds another 1, so check the saved scores before retrying after a connection loss.

```sql
UPDATE device_lookup
SET score = score + 1
WHERE group_name IN ('A', 'B');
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

## Constraints {#constraints}

- You cannot change a primary key in `SET`.
- If several rows match, all are updated. Check the count and values with the same condition before running the update.
- Enclose JSON path strings in single quotes (`'$.key'`). Double quotes denote SQL identifiers.
- For numeric JSON comparisons, use typed functions such as `JSON_EXTRACT_INTEGER` and `JSON_EXTRACT_DOUBLE`.

## Related documentation {#related-documentation}

- [Create a table and verify conditional changes](/dbms/tables/lookup/predicate-update-delete/)
- [Conditional LOOKUP deletes](/dbms/sql/syntax/dml-syntax/lookup-predicate-delete-syntax/)
- [LOOKUP SQL/JSON Support Matrix](/dbms/reference/support-scope-constraints/lookup-sql-json/)
