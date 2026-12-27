---
type: dbms
title: Create, alter, and drop VOLATILE tables
weight: 30
toc: true
description: Compare a restart with DROP, check how automatic IDs reset, and inspect NULLs in an ARRAY column added to existing rows.
nextstep: tables/volatile/data-input-mutation
aliases:
  - /dbms/volatile-table-usage/create-alter-drop/
  - /dbms-9.0/volatile-table-usage/create-alter-drop/
---

{{< dbms_since >}}

You can still query a VOLATILE table by the same name after a server restart. The rows are gone.
Separate initial installation steps from service restart steps.

| Task | Table definition | Rows |
|---|---|---|
| Initial creation | Created | Empty |
| Server restart | Retained | Empty. Automatic numbering restarts at 1. |
| `DELETE` without a predicate | Retained | All rows removed |
| `DROP TABLE` | Cleared | All rows removed |

<a id="original-85-creating-volatile-tables"></a>

## Create and manage VOLATILE tables {#create-and-manage-volatile-tables}

Create `vtable` for temporary results and immediately drop it. The device status examples later
use a separate table.

### Create {#create}

```sql
create volatile table vtable (id1 integer, name varchar(20));
```

### Drop {#drop}

```sql
drop table vtable;
```

<a id="differences-persistence-ddl"></a>

<a id="persistence-differences-and-ddl-ref"></a>

## Persistence differences and DDL {#persistence-differences-and-ddl}

VOLATILE stores rows only in memory. The table structure persists on disk.

### Persistence comparison {#persistence-comparison}

| Item | VOLATILE | LOOKUP | TRANSACTION | TAG | LOG |
|------|----------|--------|-----|-----|-----|
| Storage | Memory | Disk | Disk | Disk | Disk |
| Data retained after server restart | X | O | O | O | O |
| Table structure (DDL) retained | O | O | O | O | O |

### DDL behavior {#ddl-behavior}

A VOLATILE table loses its rows on restart. Its definition is stored persistently just like other
tables. Reload the initial data into that definition after restart.

```sql
-- Create the table definition only once.
CREATE VOLATILE TABLE ch10_ddl (
    sensor_id  VARCHAR(64) PRIMARY KEY,
    value      DOUBLE,
    updated_at DATETIME
);
```

### Creation syntax {#creation-syntax}

The basic syntax is `CREATE VOLATILE TABLE table_name (column definitions, ...)`. If you need key-based
updates or deletions, assign `PRIMARY KEY` to one column.

- `PRIMARY KEY` is optional.
- Specify just one PRIMARY KEY column.

### AUTO_INCREMENT PRIMARY KEY {#auto_increment-primary-key}

{{< dbms_since "v8.7.0" >}}

To have the server generate a numeric PRIMARY KEY, specify `AUTO_INCREMENT` on a single `LONG` or
`INT64` column.

```sql
CREATE VOLATILE TABLE ch10_ddl_seq (
    request_id LONG PRIMARY KEY AUTO_INCREMENT,
    payload    VARCHAR(256)
);

INSERT INTO ch10_ddl_seq(payload) VALUES('refresh');
```

The server generates a value if you omit the primary key (PK) column or supply NULL. A single `INSERT ... VALUES`
can also specify a key in the range `0..INT64_MAX`. If the supplied key is at least the next automatic
value, the next value advances to `explicit value + 1`. A smaller key does not rewind the sequence.
VOLATILE tables using AUTO_INCREMENT cannot use `INSERT ... SELECT` or `ON DUPLICATE KEY UPDATE`.

Because VOLATILE table data is lost on server restart, the next automatic value also restarts at 1.
The table definition remains and does not need to be recreated. For obtaining the inserted ID
through an SDK, see [ROWID and INSERT Result IDs](/dbms/sql/rowid/).

### Add and drop columns {#add-and-drop-columns}

In Standard Edition, you can add and drop numeric ARRAY columns in VOLATILE tables.

```sql
ALTER TABLE ch10_ddl
    ADD COLUMN (thresholds DOUBLE[2] DEFAULT [10.0, 20.0]);

ALTER TABLE ch10_ddl
    DROP COLUMN (thresholds);
```

The SQL above adds a column to an empty table and then removes it. If a VOLATILE table already
has rows, setting `DEFAULT [10.0, 20.0]` still leaves `thresholds` as **NULL for the entire array**
in those rows. Adding a regular column also leaves existing rows unfilled by the default. LOG,
LOOKUP, TRANSACTION and TAG METADATA handle existing rows differently.

For supported ARRAY element types, cardinality, and DEFAULT rules, see
[Numeric ARRAY Types](/dbms/sql/types/array/).

### Drop {#drop-2}

```sql
DROP TABLE ch10_ddl;
DROP TABLE ch10_ddl_seq;
```

### Considerations {#considerations}

- VOLATILE table DDL is stored in the database and survives server restart.
- Data is not restored automatically after restart. Configure an initial load script, for example by running machsql at startup.

## Check memory before adding a column {#add-memory}

{{< dbms-path "Memory during ADD COLUMN" "Original rows and indexes" "Allocate new rows and indexes" "Switch to new data" "Free old storage" >}}

After `ALTER TABLE SENSOR_CACHE ADD COLUMN (STATUS INTEGER DEFAULT 888)`, existing rows also have STATUS 888.
Old and new rows and indexes coexist during replacement. Variable-length storage is reused, so a fixed multiplier cannot predict peak usage.
Check usage against `VOLATILE_TABLESPACE_MEMORY_MAX_SIZE` shared with LOOKUP. If the limit triggers `ERR-01344`, existing rows, columns and indexes remain intact. Inserts into other tables may fail too. Free memory and retry off peak.
