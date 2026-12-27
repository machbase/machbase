---
type: dbms
title: Add and remove TRANSACTION keys and columns
weight: 30
toc: true
description: Check key constraints and new defaults against existing rows, then plan the order of column and index changes.
nextstep: tables/transaction/data-input-mutation
aliases:
  - /dbms/rdb-table-usage/create-alter-drop/
  - /dbms-9.0/rdb-table-usage/create-alter-drop/
---

{{< dbms_since "v8.7.0" >}}

Before adding a key to a live business table, check existing values for NULLs and duplicates. In
this exercise, insert one row, then [add a key](#create-rdb-primary-key-index), [apply column defaults](#alter-rdb-table)
and [remove indexes and columns](#column-changes-and-dependent-objects-ref) in order.

{{< callout type="warning" >}}
In 9.0, attempting a schema change may commit earlier changes first. Finish business transactions
and run the DDL on a separate connection. See [How to handle DDL errors](/dbms/tables/transaction/transaction/#ddl-outcome).
{{< /callout >}}

<a id="create-rdb-table"></a>

<a id="create-a-table-ref"></a>

## Create a table {#create-a-table}

This exercise follows a single order item through every step. If `ALTER TABLE` fails, stop before
making any further changes or deletions. Check the table and column names.

| Step | Required names and state |
|---|---|
| Initial registration | ID 1, code `P-01` and quantity 10 in `ch8_ddl` |
| Add columns | Query the three columns only after adding `label`, `status` and `limits` successfully |
| Rename a column | Query the new name after `code` changes to `product_code` |
| Rename a table | Continue to the delete-all example only after verifying ID 1 in `ch8_product` |

`tx_existing_key_lab` is a separate exercise midway through the sequence for checking a composite key.

```sql
CREATE TRANSACTION TABLE ch8_ddl (
    id   LONG,
    code VARCHAR(32),
    qty  INTEGER
);
INSERT INTO ch8_ddl VALUES (1, 'P-01', 10);
```

<a id="create-rdb-primary-key-index"></a>

<a id="create-keys-and-indexes-ref"></a>

## Create keys and indexes {#create-keys-and-indexes}

```sql
CREATE PRIMARY KEY INDEX ch8_ddl_pk ON ch8_ddl(id);
CREATE UNIQUE INDEX ch8_ddl_code ON ch8_ddl(code);
CREATE INDEX ch8_ddl_qty ON ch8_ddl(qty);
```

In machsql, check index names and columns using the following command. Skip it in an SDK.

```text
SHOW INDEX ch8_ddl_code;
```

The id column is the sole PRIMARY KEY. The code column is a separate business key. Existing duplicates
or NULL values in the primary key can prevent creation. Use CREATE UNIQUE INDEX for a composite
unique key. A UNIQUE clause inside CREATE TABLE is unsupported.

<a id="create-rdb-auto-increment"></a>

For automatic numbering, specify `LONG PRIMARY KEY AUTO_INCREMENT` at creation. This section supplies
id manually. Avoid running both definitions on the same object. See [AUTO_INCREMENT](/dbms/sql/syntax/auto-increment-syntax/)
for a separate exercise.

<a id="alter-rdb-table"></a>

<a id="add-a-composite-primary-key-to-an-existing-table-ref"></a>

### Add a composite primary key to an existing table {#add-a-composite-primary-key-to-an-existing-table}

Add the key to a table that has no primary key yet. Existing NULL or duplicate key combinations
cause creation to fail. The query returns (1, 2).

```sql
CREATE TRANSACTION TABLE tx_existing_key_lab (a INTEGER, b INTEGER);
INSERT INTO tx_existing_key_lab VALUES (1, 2);
CREATE PRIMARY KEY INDEX tx_existing_key_pk ON tx_existing_key_lab (b, a);
SELECT a, b FROM tx_existing_key_lab ORDER BY b, a;
DROP TABLE tx_existing_key_lab;
```

## Add columns and defaults {#add-columns-and-defaults}

```sql
ALTER TABLE ch8_ddl ADD COLUMN (label VARCHAR(64));
ALTER TABLE ch8_ddl ADD COLUMN (status VARCHAR(16) DEFAULT 'NEW');
ALTER TABLE ch8_ddl ADD COLUMN (limits DECIMAL(12)[2] DEFAULT [10, 20]);

SELECT id, label, status, limits FROM ch8_ddl ORDER BY id;
```

In row 1, label is NULL, status is NEW, and limits is [10, 20]. Adding an ARRAY column without
DEFAULT gives existing rows a whole-array NULL.

The `ADD COLUMN` clause accepts different `DEFAULT` values from those permitted in `CREATE TABLE`
with `DEFAULT`. As shown above, `ADD COLUMN` accepts a value matching the column type. In `CREATE TABLE`
column definitions, only `DATETIME` with `DEFAULT SYSDATE` is allowed. Other types or other default
values raise `ERR-02346` and `ERR-02347`, respectively. If you need a default when creating a table,
create the table first and add the column using `ADD COLUMN`, or supply the value in the insert
statement. Distinguish this from an array containing some NULL elements.

Enclose column definitions in parentheses. Check this ALTER TABLE syntax carefully if you use another
DBMS. TRANSACTION cannot change column length or type using MODIFY COLUMN. If you need that change,
plan a migration to a new schema.

<a id="column-changes-and-dependent-objects-ref"></a>

## Column changes and dependent objects {#column-changes-and-dependent-objects}

```sql
DROP INDEX ch8_ddl_qty;
ALTER TABLE ch8_ddl DROP COLUMN (qty);
ALTER TABLE ch8_ddl DROP COLUMN (label);
ALTER TABLE ch8_ddl DROP COLUMN (limits);
ALTER TABLE ch8_ddl RENAME COLUMN code TO product_code;

SELECT id, product_code, status FROM ch8_ddl;
```

In machsql, check index names and columns using the following command. Skip it in an SDK.

```text
SHOW INDEX ch8_ddl_code;
```

Existing row 1 retains P-01 and NEW, and the business-key index remains. Check PRIMARY KEY, UNIQUE,
ordinary, and JSON path indexes before changing referenced columns. The last user column cannot be
dropped.

A VIEW reference can prevent you from renaming or dropping its table or column. Check application
SQL and prepared statements as well. After DDL, check whether you need to prepare statements again
before reuse.

```sql
ALTER TABLE ch8_ddl RENAME TO ch8_product;
SELECT id, product_code, status FROM ch8_product;
```

The table formerly named `ch8_ddl` is now `ch8_product`. Check that row 1 still contains `P-01`
and `NEW`. A missing column addition or rename can cause `ERR-02056`. An incomplete table rename
can cause `ERR-02025`. Check that the corresponding step succeeded first.

<a id="drop-rdb-table"></a>

<a id="delete-all-rows-and-drop-the-table-ref"></a>

## Delete all rows and drop the table {#delete-all-rows-and-drop-the-table}

{{< callout type="warning" >}}
The following commands empty `ch8_product` and then drop the practice table. In 9.0, `TRUNCATE`
commits the deletion immediately. `ROLLBACK` cannot bring the rows back.
{{< /callout >}}

```sql
BEGIN;
TRUNCATE TABLE ch8_product;
SELECT COUNT(*) AS during_delete FROM ch8_product;
ROLLBACK;
SELECT COUNT(*) AS after_rollback FROM ch8_product;
DROP TABLE ch8_product;
```

{{< dbms_version_status "changed" "v9.0.0" >}}

In 9.0, both counts are 0. ROLLBACK cannot undo a deletion committed by TRUNCATE. If rollback is
required, use DELETE on a TRANSACTION table and avoid running DDL afterward.

In **8.7**, the counts are 0 and 1, respectively. On TRANSACTION tables, TRUNCATE is treated as
an all-row deletion that can be rolled back inside an explicit transaction. Check the deletion
rules for other table types separately. To [delete TAG data](/dbms/tables/tag/operations-lifecycle/),
use `DELETE` with a specified range. The final DROP removes data, the definition and associated indexes.

[Migration guide](/dbms/reference/support-scope-constraints/compatibility-version/#upgrade90)

<a id="rdb-ddl-operation-notes"></a>

<a id="operational-ddl-considerations-ref"></a>

## Operational DDL considerations {#operational-ddl-considerations}

A BEGIN block cannot guarantee rollback of subsequent schema changes. Active transactions and open
cursors on the same table can block DDL, so close result sets and finish business transactions first.

ADD/DROP COLUMN modify both the catalog and separate storage files. If the server stops during the
operation, do not repeat the DDL before restart recovery finishes. After recovery, check DESC,
representative SELECT/INSERT operations, indexes, views, and server logs. Do not recover by moving,
editing, or deleting internal storage files directly.

If the schema differs from expectations, review the original DDL, execution sequence, and first
error together. This is more useful than examining only the last error.

## When a name cannot be reused {#name-busy}

If `SHOW TABLES` omits the name but creation fails with `ERR-02390`, check [pending CREATE or DROP cleanup](/dbms/reference/error-codes/#cleanup-name).
