---
type: dbms-v2
title: "Choose a V$ view by task"
weight: 20
toc: true
original: /dbms/reference/system-catalog/virtual/
description: "Match sessions to statements and compare effective settings, disk usage, and the time of the last license check."
nextstep: reference/system-catalog/virtual-table-full
---

{{< v2-lookup "Find the view for your task" "Try storage, session or V$INSERT" >}}

A connection can remain open after its query ends. A row you just stored may be newer than the last storage check. Start by deciding **which connection and which point in time** you need to inspect.

{{< dbms_since >}}

| Point in time | First check | Then compare |
|---|---|---|
| Connections open now | `ID` and `CLOSED` in [V$SESSION](#vsession) | `SESS_ID` and statement state in [V$STMT](#vstmt) |
| Last validation or load with error collection | [V$INSERT_RESULT](/dbms-v2/reference/system-catalog/virtual-table-full/#vinsert-result) on the same connection | `STATUS`, `APPLY_STATUS` and source and target counts |
| Server startup settings and current connection values | `VALUE` and `DEFLT` in [V$PROPERTY](#vproperty) | `QUERY_TIMEOUT` and `SQL_LOGGING` per connection |
| Last storage check | [V$LICENSE_INFO](#vlicense_info) | Distinguish it from [file system utilization](#vstorage_usage). |
| Last retention processing point | [V$RETENTION_JOB](/dbms-v2/reference/system-catalog/virtual-table-full/#vretention_job) | Scheduled time and last deletion cutoff |

Virtual tables are read-only. If you see zero rows, verify the target database, account, continued use of the same connection and whether the operation is still in progress.

## Virtual tables {#virtual-tables}

| Category | Table | Description |
|---------|------------|------|
| Session/System | `V$VERSION` | Server version information |
| Session/System | `V$SESSION` | Connected sessions |
| Load | [`V$INSERT_RESULT`](/dbms-v2/reference/system-catalog/virtual-table-full/#vinsert-result) | Validation and load results |
| Load | [`V$INSERT_ERRORS`](/dbms-v2/reference/system-catalog/virtual-table-full/#vinsert-errors) | Rejected rows |
| Load | [`V$INSERT_ERROR_SUMMARY`](/dbms-v2/reference/system-catalog/virtual-table-full/#vinsert-error-summary) | Counts by cause |
| Database | `V$DATABASES` | Active/mounted database status |
| Database | `V$DATABASE_OPERATIONS` | Database lifecycle operation history |
| Session/System | `V$STMT` | Running SQL statements |
| Session/System | `V$PROPERTY` | Current server settings |
| Session/System | `V$SYSMEM` | System memory usage |
| Session/System | `V$SYSSTAT` | System statistics |
| Session/System | `V$SYSTIME` | System time statistics |
| Storage | `V$STORAGE` | Storage file size summary |
| Storage | `V$STORAGE_USAGE` | Disk usage and usage limit ratio |
| Storage | `V$STORAGE_TABLES` | Storage usage per table |
| Storage | `V$STORAGE_MOUNT_DATABASES` | Mounted backup databases |
| Tag Rollup | `V$ROLLUP` | Rollup job status |
| TAG tables | `V$<TABLE>_STAT` | Per-table tag and axis statistics. The actual name is generated from the TAG table name |
| License | `V$LICENSE_INFO` | License information |
| Internal synchronization | [V$MUTEX](/dbms-v2/reference/system-catalog/virtual-table-full/#vmutex) | Server mutex state. It does not list connections that lock specific application rows. |
| Cache | [V$PVO_CACHE_STAT](/dbms-v2/reference/configuration/pvo-cache/#checking-cache-settings) | Plan reuse and memory usage in Standard |
| Search | [V$TEXT_INDEXES](/dbms-v2/reference/system-catalog/search-indexes/#vtext_indexes), [V$VECTOR_INDEXES](/dbms-v2/reference/system-catalog/search-indexes/#vvector_indexes) | BM25, HNSW and IVF status and data awaiting indexing |
| Search | [V$VECTOR_IVF_MEMORY](/dbms-v2/reference/system-catalog/search-indexes/#ivf-memory) | Global IVF memory reserved, in use and retained |

`V$<TABLE>_STAT` is generated dynamically for each TAG table and is separate from the fixed list of global virtual tables. For column names and types by time and distance axis, see [Per-tag Statistics Views](/dbms-v2/tables/tag/query-analysis/#tag-stat-axis-schema).

## V$VERSION {#vversion}

Returns server version information.

| Column name | Description |
|----------|------|
| `BINARY_SIGNATURE` | Server version string |

```sql
SELECT binary_signature FROM v$version;
```

In 9.0, select the three columns below to check savepoint support at the same time.

```sql
SELECT edition, binary_signature, tx_savepoints FROM v$version;
```

`TX_SAVEPOINTS` indicates [savepoint support](/dbms-v2/tables/transaction/transaction/#transaction-savepoints). It is 1 in Standard and 0 in Cluster. It does not count active savepoints. `EDITION` identifies the server edition. Get the specific license type from [V$LICENSE_INFO](#vlicense_info).

## V$DATABASES {#vdatabases}

Distinguish active databases from backups attached read-only. `DATABASE_ID` identifies the logical database. `TABLESPACE_ID` identifies the storage space.

| Column | Description |
|------|------|
| `DATABASE_ID` | Logical database identifier |
| `SOURCE_DATABASE_ID` | Source database identifier of a mounted backup |
| `NAME` | Database name or mount alias |
| `KIND` | `ACTIVE` or `MOUNTED` |
| `ACCESS_MODE` | `READ_WRITE` or `READ_ONLY` |
| `CAN_USE` | Whether the database can be selected with `USE` |
| `STATE` | Lifecycle state |
| `IS_DEFAULT` | Whether this is the default `MACHBASEDB` |

```sql
SELECT database_id, name, kind, access_mode, can_use, state, is_default
  FROM v$databases
 ORDER BY database_id;
```

If `KIND` is `MOUNTED`, check the [mounted backup path and data range](/dbms-v2/reference/system-catalog/vstorage-mount/). The read-only alias does not let you change the original data. If you cannot find the intended database, compare your account, [multi-database privileges](/dbms-v2/operations/admin/multi-database/) and current database.

## V$DATABASE_OPERATIONS {#vdatabase_operations}

Check status and errors for `CREATE`, `ALTER`, `DROP`, `BACKUP`, `RESTORE`, `MOUNT` and `UMOUNT` operations. For `FAILED_NEEDS_ACTION`, check the actual state in `V$DATABASES` and the server logs together.

| Column | Description |
|------|------|
| `OPERATION_ID` | Operation identifier |
| `DATABASE_ID` | Target logical database identifier |
| `DATABASE_NAME` | Target database name |
| `STATE` | Operation state |
| `LAST_ERROR` | Failure cause |
| `CREATED_AT` | Creation timestamp |
| `UPDATED_AT` | Last update timestamp |

```sql
SELECT operation_id, database_name, state, last_error
  FROM v$database_operations
 ORDER BY operation_id DESC;
```

No recent operations may mean zero rows. Check the current attachment status in `V$DATABASES` above. Here, use `OPERATION_ID` and `LAST_ERROR` to determine why an operation failed. Compare both before repeating it.

## V$SESSION {#vsession}

Lists connected sessions and their status.

| Column name | Description |
|----------|------|
| `ID` | Session identifier |
| `CLOSED` | Whether the connection is closed (0 means active) |
| `USER_ID` | User identifier |
| `LOGIN_TIME` | Connection time |
| `CLIENT_TYPE` | Connected client type |
| `USER_NAME` | Username |
| `USER_IP` | User IP address |
| `SQL_LOGGING` | SQL trace logging bitmask for the session. It initially inherits the server setting (default `11`). See [SET SQL_LOGGING](/dbms-v2/sql/syntax/system-session-alter-syntax/#set-sql_logging). |
| `IDLE_TIMEOUT` | Idle session termination timeout in seconds |
| `QUERY_TIMEOUT` | Query execution and response timeout in seconds. In 9.0, this includes DML lock waits. |
| `DDL_LOCK_TIMEOUT` | DDL lock wait timeout in seconds (Standard only). 0 returns an immediate error on conflict. |
| `CURRENT_DB_ID`, `CURRENT_DB_NAME` | ID and name of the logical database used by the current connection |
| `TIMEZONE`, `TIMEZONE_OFFSET` | Connection time zone and current UTC offset in seconds |

```sql
-- List currently active sessions
SELECT id, user_name, user_ip, client_type, login_time
  FROM v$session
 WHERE closed = 0
 ORDER BY login_time;
```

Use `V$PROPERTY.VALUE` to check the active server setting. Each row in `V$SESSION` shows that session’s mask.

```sql
SELECT NAME, VALUE FROM V$PROPERTY WHERE NAME = 'SQL_LOGGING';
SELECT ID, SQL_LOGGING FROM V$SESSION;
```

### Compare server defaults with existing connections {#compare-server-defaults-with-existing-connections}

After a server change, your pool may retain old connections, or an application may have overridden a session setting. In 9.0 Standard, use the following steps to compare server and connection settings side by side.

```sql
SELECT name, value, deflt FROM v$property
WHERE name IN ('SQL_LOGGING', 'SESSION_QUERY_TIMEOUT_SEC',
               'SESSION_IDLE_TIMEOUT_SEC', 'DDL_LOCK_TIMEOUT')
ORDER BY name;

SELECT id, current_db_name, sql_logging, query_timeout, idle_timeout, ddl_lock_timeout
FROM v$session WHERE closed = 0 ORDER BY id;
```

For example, if the server default is `SQL_LOGGING=11` but an existing connection has a different value, check [session SQL logging](/dbms-v2/sql/syntax/system-session-alter-syntax/#set-sql_logging). Zero for `QUERY_TIMEOUT` or `IDLE_TIMEOUT` disables that timeout. Zero for `DDL_LOCK_TIMEOUT` makes conflicting DDL fail without waiting. In Cluster, omit `DDL_LOCK_TIMEOUT` from the check.

## V$STMT {#vstmt}

Displays information about SQL statements that are running or waiting.

| Column name | Description |
|----------|------|
| `ID` | Query identifier |
| `SESS_ID` | Identifier of the session executing the query |
| `STATE` | Query status |
| `RECORD_SIZE` | SELECT result record size |
| `QUERY` | Query statement |

```sql
-- Check running queries
SELECT id, sess_id, state, query
  FROM v$stmt
 WHERE state LIKE 'Execute in progress%'
    OR state LIKE 'Fetch in progress%'
    OR state LIKE 'Append in progress%';
```

The condition above selects only statements with execution, fetching or Append **in progress**. For example, it excludes `Fetch prepared`. A result of zero rows does not mean there are no connections. The next example joins active sessions and statements without displaying the SQL text.

```sql
SELECT s.id AS session_id, s.current_db_name, q.id AS stmt_id, q.state
FROM v$session s JOIN v$stmt q ON q.sess_id = s.id
WHERE s.closed = 0
ORDER BY s.id, q.id LIMIT 10;
```

If several rows share a `SESSION_ID`, inspect each statement open on that connection. This inner join excludes connections with no statements. Check `V$SESSION` for connections themselves. In Cluster, compare node names too. Mask user addresses, statement text and input values before sharing results externally.

## V$PROPERTY {#vproperty}

`VALUE` is the effective server value and `DEFLT` the built-in default. Check `V$SESSION` for timeouts changed on individual connections. Some settings [retain a value only for compatibility](/dbms-v2/reference/configuration/configuration/#collector_timeout_sec) even though their names still appear.

| Column name | Description |
|----------|------|
| `NAME` | Property name |
| `VALUE` | Current value |
| `TYPE` | Data type |
| `DEFLT` | Default |
| `MIN` | Minimum |
| `MAX` | Maximum |

```sql
-- Check specific settings
SELECT name, value, deflt
  FROM v$property
 WHERE name IN ('PORT_NO', 'TRACE_LOG_LEVEL', 'MAX_SESSION_COUNT');

-- Query settings that differ from defaults
SELECT name, value, deflt
  FROM v$property
 WHERE value <> deflt
 ORDER BY name;
```

The second query uses `<>` to find current values that differ from defaults. Settings running at their default values are absent from these results. To check a specific setting, filter by name as in the first query and compare both values.

## System catalogs no longer supported from 8.7.0 {#removed-catalogs-870}

{{< dbms_version_status "unsupported" "v8.7.0" >}}

These catalogs apply to 8.5 installations. See [Features Removed in 8.7.0](/dbms-v2/reference/support-scope-constraints/compatibility-version/#removed-features-870) for replacements and the upgrade check.

| Feature | Catalogs | Support status |
|---|---|---|
| DB HTTP/REST | `V$HTTP_STATUS` | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| Result Cache | `V$RS_CACHE_LIST`, `V$RS_CACHE_STAT` | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| STREAM SQL | `SYS_STREAM_STMTS`, `V$STREAMS` | {{< dbms_version_status "unsupported" "v8.7.0" >}} |

See the [system catalog](/dbms-8.5/configuration/virtual-table/) for earlier columns and query examples.

## V$STORAGE_USAGE {#vstorage_usage}

This view shows the usage of the file system containing `DBS_PATH`. It can include other applications’ files on that file system. Express calculates the size of the DBS files used for query restrictions under [separate rules](/dbms-v2/operations/license/#thresholds).

| Column name | Description |
|----------|------|
| `TOTAL_SPACE` | Total capacity of the file system containing the data directory (MiB) |
| `USED_SPACE` | Space in use on this file system (MiB) |
| `USED_RATIO` | Usage ratio (%) |
| `RATIO_CAP` | Utilization limit (%). Shows 100 if `DISK_USED_RATIO_CAP=0`. |

```sql
SELECT total_space, used_space, used_ratio, ratio_cap
  FROM v$storage_usage;
```

### When RATIO_CAP shows 100 {#when-ratio-cap-shows-100}

```sql
SELECT name, value, deflt FROM v$property
WHERE name IN ('DISK_USED_RATIO_CAP', 'DBS_PATH') ORDER BY name;
```

The default value 0 for `DISK_USED_RATIO_CAP` disables this configured limit. `RATIO_CAP` then shows 100, which does not guarantee that disk space is available. In Standard, if you set a limit from 1 to 99, ingestion and index builds are affected when `USED_RATIO` reaches it. Cluster allows only 0 for this setting.

| Symptom | Values to compare |
|---|---|
| Ingestion or index builds stop. | `USED_RATIO`, the configured `DISK_USED_RATIO_CAP`, actual free space and logs |
| New SELECT statements are blocked in default Express. | [Error 3038 and the last successful check log](/dbms-v2/troubleshooting/express-3038/). While blocked, this query also fails. |
| Find space occupied by one table. | Compare ID and tablespace in [V$STORAGE_TABLES](/dbms-v2/reference/system-catalog/virtual-table-full/#vstorage_tables) with [M$SYS_TABLES](/dbms-v2/reference/system-catalog/meta/#msys_tables). |

## V$SYSMEM {#vsysmem}

Returns system memory usage.

| Column name | Description |
|----------|------|
| `ID` | Memory manager identifier |
| `NAME` | Memory manager name |
| `USAGE` | Current usage |
| `MAX_USAGE` | Recorded peak usage |

```sql
SELECT name, usage, max_usage
  FROM v$sysmem
 ORDER BY usage DESC;
```

`USAGE` gives the bytes currently used by this memory manager. `MAX_USAGE` is the observed peak. Peaks may occur at different times, so their sum cannot establish peak memory use for the entire server. Also distinguish [server memory limits](/dbms-v2/reference/configuration/configuration/#memory-budget) from the process memory reported by the OS.

## V$LICENSE_INFO {#vlicense_info}

Returns server license information.

| Column name | Description |
|----------|------|
| `ID` | License ID |
| `ISSUE_DATE` | Issue date |
| `TYPE` | License type |
| `CUSTOMER` | Customer name |
| `PROJECT` | Project name |
| `INSTALL_DATE` | Installation date |
| `VIOLATE_STATUS` | License violation status |
| `VIOLATE_MSG` | License violation message |

```sql
SELECT id, type, customer, issue_date,
       install_date, violate_status, violate_msg
  FROM v$license_info;
```

In Express, usage can reach a warning threshold even when `VIOLATE_STATUS` is 0. DBS usage in `VIOLATE_MSG` reflects the last successful check. Compare the warning and blocking thresholds in [Storage warnings and restrictions](/dbms-v2/operations/license/#thresholds). When sharing diagnostics, omit the customer name, license ID and project name.

## Listing all virtual tables {#listing-all-virtual-tables}

```sql
-- List all V$ virtual tables available on the current server
SELECT name
  FROM v$tables
 WHERE name LIKE 'V$%'
 ORDER BY name;
```

> Virtual tables are read-only. Tables available only in Cluster Edition, such as V$NODE_STATUS and V$REPLICATION, cannot be queried in Standard Edition.

## Catalog changes in 9.0.0 {#removed-catalogs-900}

| Catalog item | Earlier use | Support status |
| --- | --- | --- |
| `SYS_COLLECTORS` | Registered Collectors | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `SYS_COLLECTORMANAGERS` | Collector managers and connection addresses | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `V$SESSION.TRANSACTION_BUSY_TIMEOUT_MS` | 8.7 session write wait in milliseconds | {{< dbms_version_status "unsupported" "v9.0.0" >}} |

[Support ending in 9.0.0](/dbms-v2/reference/support-scope-constraints/compatibility-version/#removed-features-900)
