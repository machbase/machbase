---
type: dbms
title: Insert, update and delete LOOKUP rows by key
weight: 40
toc: true
description: Register codes, update status, and handle duplicate keys. Check the Append policy and when to use TABLE_REFRESH.
nextstep: tables/lookup/query-analysis
aliases:
  - /dbms/lookup-table-usage/data-input-mutation/
  - /dbms-9.0/lookup-table-usage/data-input-mutation/
---

{{< dbms_since >}}

Register the codes `TEMP` and `PRESS`. Temporarily disable `TEMP`, then supply the same key again
to update its name and status. Finally delete only `PRESS`.

| Step | State to check |
|---|---|
| Initial registration | Both codes are `ACTIVE` |
| [UPDATE](#update-lookup-basic) | Only `TEMP` is `INACTIVE` |
| [Update by the same key](#upsert-lookup) | `TEMP` has the name `Temperature sensor` and status `ACTIVE` |
| [Delete by key](#original-85-deleting-data) | `PRESS` is gone. Only `TEMP` remains. |

Use this approach to change the display name from the next query onward while keeping the measurement
history intact.

<a id="original-85-inserting-data"></a>

## Prepare the example table {#prepare-the-example-table}

Run the following examples in order through the final cleanup statements.

<a id="insert-lookup-basic"></a>

```sql
CREATE LOOKUP TABLE ch9_mutation (
    code       VARCHAR(32) PRIMARY KEY,
    label      VARCHAR(64),
    status     VARCHAR(16),
    updated_at DATETIME
);

INSERT INTO ch9_mutation VALUES ('TEMP', 'Temperature', 'ACTIVE', NOW);
INSERT INTO ch9_mutation VALUES ('PRESS', 'Pressure', 'ACTIVE', NOW);
```

If a sequence key is needed, see [SEQUENCE](/dbms/tables/lookup/sequence-column/).

<a id="update-lookup-basic"></a>

## UPDATE {#update}

Use a PRIMARY KEY predicate for single-row changes.

```sql
UPDATE ch9_mutation
SET status = 'INACTIVE',
    updated_at = NOW
WHERE code = 'TEMP';
```

Before changing multiple rows, query the targets with the same `WHERE` clause. For a single-row
change, a `PRIMARY KEY` predicate is recommended because it identifies the target clearly and can
use an index.

You cannot UPDATE the PRIMARY KEY column itself. To change a key, delete the existing row and insert
it again with the new key. LOOKUP cannot group those statements into a TRANSACTION table transaction,
so plan for a failure between them and update any referring data accordingly.

<a id="upsert-lookup"></a>

## Duplicate-key handling {#duplicate-key-handling}

Use `ON DUPLICATE KEY UPDATE` when a duplicate key in SQL INSERT should update an existing row.

```sql
INSERT INTO ch9_mutation
VALUES ('TEMP', 'Temperature sensor', 'ACTIVE', NOW)
ON DUPLICATE KEY UPDATE SET label = 'Temperature sensor', status = 'ACTIVE', updated_at = NOW;
```

If Append sends the same primary key, `LOOKUP_APPEND_UPDATE_ON_DUPKEY` controls whether it can
update the existing row. This setting is independent of the SQL duplicate key clause. Check its
value on your server.

```sql
SELECT name, value
FROM v$property
WHERE name = 'LOOKUP_APPEND_UPDATE_ON_DUPKEY';
```

<a id="refresh-lookup-table"></a>

## TABLE_REFRESH {#table_refresh}

Use `TABLE_REFRESH` to reload persistent LOOKUP data into the active in-memory table.

```sql
EXEC TABLE_REFRESH(ch9_mutation);
```

You do not need to refresh after each change made with ordinary SQL. The target must be a LOOKUP
table in the current database. A read-only database does not allow this operation. For table names,
privileges and errors, see [TABLE_REFRESH syntax](/dbms/sql/syntax/execute-procedure-syntax/#table-refresh).
For cluster procedures, see [Operations and lifecycle](/dbms/tables/lookup/operations-lifecycle/).

<a id="original-85-deleting-data"></a>

## Delete LOOKUP data {#delete-lookup-data}

Use a PRIMARY KEY predicate for single-row deletion.

```sql
DELETE FROM ch9_mutation
WHERE code = 'PRESS';
```

A general predicate deletes all matching rows. Omit WHERE to delete every row.

```sql
DELETE FROM ch9_mutation;
DROP TABLE ch9_mutation;
```

<a id="mutation-lookup-checklist"></a>

## Modification checklist {#modification-checklist}

- Use PRIMARY KEY predicates for single-row changes.
- Before bulk changes with general predicates, query the target scope using the same predicates.
- Check backups or reload sources before deleting all rows.
- Change PRIMARY KEY values with DELETE followed by INSERT.
- Check `LOOKUP_APPEND_UPDATE_ON_DUPKEY` for Append duplicate-key handling.
- Use `EXEC TABLE_REFRESH(table_name)` only when the in-memory LOOKUP data needs to be reloaded from disk.
