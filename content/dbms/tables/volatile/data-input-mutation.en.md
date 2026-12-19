---
type: dbms
title: Handle duplicate keys and delete rows in VOLATILE
weight: 40
toc: true
description: Register a new state or update the existing row. Compare upserts with and without SET and key-based UPDATE and DELETE.
nextstep: tables/volatile/query-analysis
aliases:
  - /dbms/volatile-table-usage/data-input-mutation/
  - /dbms/volatile-table-usage/on-duplicate-key-update/
  - /dbms-9.0/volatile-table-usage/data-input-mutation/
  - /dbms-9.0/volatile-table-usage/on-duplicate-key-update/
---

{{< dbms_since >}}

Change the direction of device 1 from `west` to `south` and update its reference count separately.
When a key already exists, omitting `SET` replaces the entire row with the input values. [VOLATILE with automatic numbering](/dbms/tables/volatile/create-alter-drop/)
does not allow this duplicate key syntax.

| Task | Method |
|---|---|
| Register new devices and update existing ones | [ON DUPLICATE KEY UPDATE](#on-duplicate-key-update) |
| Set an existing device’s count to 1 | [UPDATE by key](#volatile-primary-key-update) |
| Remove just one retired device | [DELETE by key](#original-85-deleting-data) |

<a id="original-85-insert-update"></a>
<a id="on-duplicate-key-update"></a>

## Insert and update data {#insert-and-update-data}

Run the following examples in order through the final cleanup statement. To repeatedly change values
for the same key, such as current state, define a `PRIMARY KEY` and use `ON DUPLICATE KEY UPDATE`.

```sql
CREATE VOLATILE TABLE ch10_mutation (
    id         INTEGER PRIMARY KEY,
    direction  VARCHAR(10),
    refcnt     INTEGER
);

INSERT INTO ch10_mutation VALUES (1, 'west', 0);
INSERT INTO ch10_mutation VALUES (2, 'east', 0);

INSERT INTO ch10_mutation VALUES (1, 'south', 0)
ON DUPLICATE KEY UPDATE;

INSERT INTO ch10_mutation VALUES (1, 'south', 0)
ON DUPLICATE KEY UPDATE SET refcnt = 1;

SELECT * FROM ch10_mutation ORDER BY id;
```

| ID | Initial direction and count | Update without `SET` | Update with `SET refcnt = 1` |
|---|---|---|---|
| 1 | west, 0 | south, 0 | south, 1 |
| 2 | east, 0 | east, 0 | east, 0 |

A missing key causes an insert. If the key exists, omitting `SET` replaces the entire row with
the input values. Including `SET` updates only the listed columns. You cannot update the `PRIMARY KEY` itself.

For bulk ingestion, see the [SDK examples](/dbms/connect/) for initialization, value binding
and error handling.

<a id="volatile-primary-key-update"></a>

## Conditional updates {#conditional-updates}

Use `UPDATE` to change selected columns of an existing row. `INSERT ... ON DUPLICATE KEY UPDATE`
inserts a missing row or updates an existing one. `UPDATE` only changes a row that already exists.

A VOLATILE `UPDATE` requires a `WHERE` clause and, as with deletion, the only allowed predicate
is `PRIMARY KEY = value`. Conditions on other columns and compound predicates are unsupported.
You cannot omit `WHERE` to update all rows.

### Trying to increment an existing value {#trying-to-increment-an-existing-value}

This optional exercise demonstrates an error. In Machbase 9.0, using `UPDATE` to set `refcnt = refcnt + 1`
on this VOLATILE table raises `ERR-02055`, leaving the count for row 2 at 0. To set the value successfully,
skip this statement and supply the new value directly as shown below.

```sql
UPDATE ch10_mutation SET refcnt = refcnt + 1 WHERE id = 2;
```

### Assign the new value directly {#assign-the-new-value-directly}

```sql
UPDATE ch10_mutation SET refcnt = 1 WHERE id = 2;
SELECT * FROM ch10_mutation ORDER BY id;
```

| ID | Direction | Reference count |
|---|---|---:|
| 1 | south | 1 |
| 2 | east | 1 |

This example sets the count for row 2 to 1. Running the same statement again does not increase
the value to 2. To accumulate counts concurrently from multiple connections, consider [conditional updates on TRANSACTION tables](/dbms/tables/transaction/data-input-mutation/)
and [lock waits](/dbms/tables/transaction/locking-conflict-timeout/).

The `SET` clause cannot specify the `PRIMARY KEY` column. To change a key, delete the existing row
and insert it again with the new key.

<a id="original-85-deleting-data"></a>

## Delete data {#delete-data}

Conditional deletion supports only `PRIMARY KEY = value`. Predicates on other columns and compound
conditions are unavailable.

```sql
DELETE FROM ch10_mutation WHERE id = 2;
SELECT * FROM ch10_mutation ORDER BY id;
DROP TABLE ch10_mutation;
```

The final query returns only `1, south, 1`. The subsequent `DROP` removes the practice table.

To clear all rows and keep the definition, omit WHERE as in `DELETE FROM table_name`. To reset
the schema as well, drop and recreate the table. Because a server restart clears only the data,
maintain a separate reload script that reuses the existing definition.
