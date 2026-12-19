---
type: dbms
title: Create a LOG table and change its columns
weight: 30
toc: true
description: Check defaults and NULLs on existing rows and identify index dependencies before adding or removing columns.
nextstep: tables/log/data-input-mutation
aliases:
  - /dbms/log-table-usage/create-alter-drop/
  - /dbms-9.0/log-table-usage/create-alter-drop/
---

{{< dbms_since >}}

As you replace a collector, add the host name and input source to the logs. Check what existing
rows contain and whether the old collector’s column order still matches.

| Check | Expected result in this example |
|---|---|
| [Add columns](#alter-log-table) | Existing rows have NULL in `host_name` and `agent` in `source_kind` |
| [Set NOT NULL](#not-null-and-existing-data-ref) | Rejected because `host_name` contains NULL |
| [Drop columns](#alter-log-limitations) | Drop dependent indexes first |
| [Delete all data](#delete-log-table-definition) | `TRUNCATE` keeps the definition. `DROP` also removes it. |

<a id="original-85-creating-log-tables"></a>

<a id="create-a-log-table-ref"></a>

## Create a LOG table {#create-a-log-table}

`CREATE TABLE` without a table type creates a TRANSACTION table. Use `CREATE LOG TABLE` in this exercise.

```sql
CREATE LOG TABLE ch7_ddl (
    event_id INTEGER,
    category VARCHAR(32),
    severity SHORT,
    message  VARCHAR(128)
);
INSERT INTO ch7_ddl VALUES (1, 'network', 3, 'connection timeout');
```

<a id="create-log-schema-rules"></a>

Do not redeclare the automatic `_arrival_time` column in DDL. Use a separate DATETIME column for
actual event time. LOG does not support PRIMARY KEY or UNIQUE constraints.

<a id="alter-log-table"></a>

<a id="add-columns-and-defaults-ref"></a>

## Add columns and defaults {#add-columns-and-defaults}

```sql
ALTER TABLE ch7_ddl ADD COLUMN (host_name VARCHAR(64));
ALTER TABLE ch7_ddl ADD COLUMN (source_kind VARCHAR(16) DEFAULT 'agent');
ALTER TABLE ch7_ddl ADD COLUMN (channels INT32[3] DEFAULT [1, NULL, 3]);

SELECT event_id, host_name, source_kind, channels
  FROM ch7_ddl
 ORDER BY event_id;
```

For existing row 1, `host_name` is NULL, `source_kind` is `agent`, and `channels` is `[1, NULL, 3]`.
Compare columns with and without DEFAULT. In 9.0, an ARRAY declaration sets the maximum element
count. For example, `INT32[3] DEFAULT [1, NULL]` sets the default for existing rows to the two-element
array `[1, NULL]`.

Next, rename a column and increase its string length.

```sql
ALTER TABLE ch7_ddl RENAME COLUMN category TO event_category;
ALTER TABLE ch7_ddl MODIFY COLUMN (message VARCHAR(4096));
ALTER TABLE ch7_ddl MODIFY COLUMN severity SET MINMAX_CACHE_SIZE = 1048576;

SELECT event_id, event_category, severity, message FROM ch7_ddl;
```

Existing values remain unchanged. Use `event_category` in SQL queries after renaming the column.
The MINMAX example sets 1 MiB on a numeric column. Choose an appropriate value for each table.

Be careful with type changes. Extending a VARCHAR length does not convert TEXT to VARCHAR.
`MINMAX_CACHE_SIZE` also cannot be set on variable-length columns such as VARCHAR or TEXT.

<a id="not-null-and-existing-data-ref"></a>

## NOT NULL and existing data {#not-null-and-existing-data}

Because `event_category` currently contains a value, the following change is allowed.

```sql
ALTER TABLE ch7_ddl MODIFY COLUMN event_category NOT NULL;
ALTER TABLE ch7_ddl MODIFY COLUMN event_category NULL;
```

`NOT NULL` without an option checks existing rows. It cannot be applied to `host_name`, which
contains NULL. Run the following SQL separately only if you want to verify the failure.

```sql
-- This fails because an existing row has NULL in host_name.
ALTER TABLE ch7_ddl MODIFY COLUMN host_name NOT NULL;
```

Expect `ERR-01345` in this example. Existing row 1 has no value in the newly added fifth column `host_name`.
The error leaves that row in place.

`NOT NULL NOCHECK` skips the check for existing NULL values. It neither fills existing NULL values
nor guarantees that historical data satisfies the constraint. The normal exercise does not use it.

<a id="alter-log-limitations"></a>

<a id="drop-indexes-and-columns-ref"></a>

## Drop indexes and columns {#drop-indexes-and-columns}

```sql
CREATE INDEX ch7_ddl_host_idx ON ch7_ddl(host_name) INDEX_TYPE LSM;
DROP INDEX ch7_ddl_host_idx;
ALTER TABLE ch7_ddl DROP COLUMN (host_name);
ALTER TABLE ch7_ddl DROP COLUMN (source_kind);
ALTER TABLE ch7_ddl DROP COLUMN (channels);

SELECT event_id, event_category, severity, message FROM ch7_ddl;
```

Before dropping an indexed column, drop the index that references it. You cannot drop, rename or
change the properties of the internal columns `_ARRIVAL_TIME` and `_RID`. At least one user column
must remain. You can only increase a VARCHAR length, up to 32,767 bytes.

<a id="delete-log-table-definition"></a>

<a id="delete-rows-and-drop-a-table-ref"></a>

## Delete rows and drop a table {#delete-rows-and-drop-a-table}

The commands below remove the practice data. A TRANSACTION table `ROLLBACK` cannot restore deleted LOG rows.

```sql
TRUNCATE TABLE ch7_ddl;
SELECT COUNT(*) AS remaining_rows FROM ch7_ddl;
DROP TABLE ch7_ddl;
```

After TRUNCATE, the row count is 0 and the definition remains. The final DROP removes the definition
too. To remove only older data, use [retention-based deletion](/dbms/tables/log/operations-lifecycle/).

<a id="create-log-checklist"></a>

<a id="operational-ddl-considerations-ref"></a>

## Operational DDL considerations {#operational-ddl-considerations}

Before a change, coordinate ingestion and DDL timing. Afterward, check column names, order, and
types in SQL, Appenders, and file mappings. If a resource-in-use error occurs, check which jobs use
the table before retrying.

If you are unsure which change caused the failure, compare the DDL from before the change with
the failed SQL to narrow down the cause.
