---
type: dbms
title: "Check status in the system catalog"
weight: 30
toc: true
description: "Look up object definitions in M$ and runtime status and recent results in V$. Check which information is specific to a server or connection."
nextstep: reference/system-catalog/virtual
aliases:
  - /dbms-9.0/reference/system-catalog/
---

The **system catalog** describes the tables, columns, indexes and users managed by the DBMS.
Query the system’s metadata and virtual tables with SQL to compare the defined structure with
what the server is doing now.

Your collector is connected, yet the dashboard shows no values. Start with `M$` to check whether the tables or columns were created as expected. Use `V$` for current connections, server state or recent validation results.

{{< dbms_since >}}

{{< dbms-cards >}}
reference/system-catalog/meta|Check tables and keys|Verify the database, owner, column order and automatic numbering.
stage/operations|Check stage access|Inspect enabled status, read and write access and output conflicts
reference/system-catalog/virtual|Check current activity|Compare connections, active statements, effective settings and storage.
reference/system-catalog/vrollup|Investigate delayed aggregation|Compare sources and actual jobs, then distinguish corrections from late input.
reference/system-catalog/search-indexes|Investigate fewer search results than expected|Check BM25 and vector search status, pending rows and memory reservations.
{{< /dbms-cards >}}

| Situation | Which view to use and how to interpret it |
|---|---|
| Which lines did COPY reject? | Check `START_LINE` and `REASON` in [V$INSERT_ERRORS](/dbms/reference/system-catalog/virtual-table-full/#vinsert-errors) on the same connection. |
| Is a key or required input column missing? | Check primary keys, whether NULL is allowed and automatic numbering in [M$SYS_COLUMNS](/dbms/reference/system-catalog/meta/#keys90). |
| Did the setting survive a restart? | Compare `VALUE` and `DEFLT` in [V$PROPERTY](/dbms/reference/system-catalog/virtual/#vproperty) with the per-connection values in [V$SESSION](/dbms/reference/system-catalog/virtual/#vsession). |
| Why does data remain after I register a retention policy? | Compare the definition in [M$RETENTION](/dbms/reference/system-catalog/meta/#mretention) with the actual assignment and deletion cutoff in [V$RETENTION_JOB](/dbms/reference/system-catalog/virtual-table-full/#vretention_job). |
| Are you inspecting a backup from an earlier point in time? | Check `MOUNTDB` and `PATH` in [V$STORAGE_MOUNT_DATABASES](/dbms/reference/system-catalog/vstorage-mount/), then compare `KIND` in [V$DATABASES](/dbms/reference/system-catalog/virtual/#vdatabases). |
| Are queries blocked despite available disk space? | Distinguish the file system utilization in [V$STORAGE_USAGE](/dbms/reference/system-catalog/virtual/#vstorage_usage) from the [Express storage check](/dbms/troubleshooting/express-3038/). |
| Is recent data missing from an index? | Find the relevant job in [search index status](/dbms/reference/system-catalog/search-indexes/) or [ROLLUP processing status](/dbms/reference/system-catalog/vrollup/). |

[V$BACKUP_*](/dbms/reference/system-catalog/backup/) · [SHOW BACKUP](/dbms/backup/show/) · [MOUNT TABLE](/dbms/backup/mount-table/)

First check the application’s actual account and connected database. Some views show only objects you own or have privileges to query. An administrator’s connection cannot retrieve diagnostics specific to another connection, such as `V$INSERT_RESULT`.

## General rules {#general-rules}

- All system catalog tables are **read-only**. `INSERT`, `UPDATE`, and `DELETE` return errors.
- `M$` tables automatically reflect DDL operations (`CREATE`, `ALTER`, and `DROP`).
- `V$` includes both current status and records of recently completed work. Check how often each view updates and which data it covers.
- Use the following queries to list all tables.

```sql
-- List all metadata tables
SELECT name FROM m$tables ORDER BY name;

-- List all virtual tables
SELECT name FROM v$tables WHERE name LIKE 'V$%' ORDER BY name;
```

`M$TABLES` lists metadata tables themselves. Find your equipment tables in [M$SYS_TABLES](/dbms/reference/system-catalog/meta/#msys_tables). Since `V$TABLES` may also include TAG-specific statistics views, its row count can differ between servers.

### Check the actual column names in 9.0 {#check-the-actual-column-names-in-9-0}

This query looks up just six status columns in `V$SESSION`. `V$COLUMNS` shows the column **definitions**. Read the values for real connections from `V$SESSION`.

```sql
SELECT t.name AS view_name, c.id, c.name AS column_name
FROM v$tables t JOIN v$columns c
  ON c.database_id = t.database_id
 AND c.tablespace_id = t.tablespace_id
 AND c.table_id = t.id
WHERE t.name = 'V$SESSION'
  AND c.name IN ('CURRENT_DB_NAME', 'QUERY_TIMEOUT', 'DDL_LOCK_TIMEOUT',
                 'TIMEZONE', 'TIMEZONE_OFFSET', 'SQL_LOGGING')
ORDER BY c.id;
```

In 9.0 Standard, if all six columns are defined, the query returns 6 rows even with only one connected session. Cluster omits the Standard-only `DDL_LOCK_TIMEOUT`. Use the same method to check definitions on your installed server when a tool from another version cannot find a column.

## Subsections {#subsections}

| Section | Description |
|------|------|
| [Metadata Table Dictionary](/dbms/reference/system-catalog/meta/) | Schema metadata tables such as M$SYS_TABLES and M$SYS_COLUMNS |
| [Virtual Table Dictionary](/dbms/reference/system-catalog/virtual/) | Dynamic views such as V$SESSION, V$STMT, and V$PROPERTY |
| [Per-TAG statistics views](/dbms/tables/tag/query-analysis/#tag-stat-axis-schema) | Time- and distance-axis schemas and queries for `V$<TABLE>_STAT` |
| [V$ROLLUP Dictionary](/dbms/reference/system-catalog/vrollup/) | Rollup job status view columns |
| [V$STORAGE_MOUNT_DATABASES reference](/dbms/reference/system-catalog/vstorage-mount/) | Mounted backup database view columns |
| [Search index status and IVF memory](/dbms/reference/system-catalog/search-indexes/) | Search index and IVF diagnostics |
| [Full virtual table reference](/dbms/reference/system-catalog/virtual-table-full/) | Column names and units for session, storage, TAG, license and cluster status |

## Search index diagnostics {#search-index-diagnostics}

{{< dbms_since "v9.0.0" >}}

See [Search index status and IVF memory](/dbms/reference/system-catalog/search-indexes/) for the columns and status values in V$TEXT_INDEXES, V$VECTOR_INDEXES and V$VECTOR_IVF_MEMORY.
