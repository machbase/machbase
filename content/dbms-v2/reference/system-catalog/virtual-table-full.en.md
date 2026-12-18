---
type: dbms-v2
title: "V$ virtual table columns"
weight: 90
toc: true
original: /dbms/reference/system-catalog/virtual-table-full/
description: "Search for a view or column to check its scope, units, and interpretation. Available views depend on the installed edition."
nextstep: reference/system-catalog/search-indexes
---

{{< v2-lookup "Quick search for virtual tables" "Try V$LICENSE_INFO, READ_REJECTED or V$ROLLUP" >}}

{{< dbms_since >}}

To see which metric changed, read its name, observation time and unit together. Enter a column name such as `QUERY_TIMEOUT` in the search field above or select a task below. `V$` views are read-only. Availability varies by server version and edition.

| What you need | First checks | Values to compare |
|---|---|---|
| Running queries | [V$SESSION](#vsession) | `SESS_ID` in [V$STMT](#vstmt) and the session `ID` |
| Why settings differ | [V$PROPERTY](#vproperty) | Built-in default `DEFLT`, current `VALUE` and settings for each connection |
| Missing input rows | [V$INSERT_RESULT](#vinsert-result) | [Error details](#vinsert-errors) and [totals by cause](#vinsert-error-summary) |
| Actual disk utilization | [V$STORAGE_USAGE](#vstorage_usage) | [Space by table](#vstorage_tables), [license status](#vlicense_info) |
| Whether older data was deleted | [V$RETENTION_JOB](#vretention_job) | [Policy definition](/dbms-v2/reference/system-catalog/meta/#mretention) and deletion cutoff |
| Hourly averages disagree | [V$ROLLUP](#vrollup) | [Compare raw and aggregated data](/dbms-v2/tables/rollup/rollup-rebuild/) and the active state of each job |
| Maintenance documents missing from search results | [Search indexes](#search-status) | Published generation, pending rows and IVF pool limits |
| Whether the correct backup is attached | [V$STORAGE_MOUNT_DATABASES](#vstorage_mount_databases) | `KIND` in [V$DATABASES](#vdatabases) and the mount alias |

Look up the names in your installation using [V$TABLES and V$COLUMNS](/dbms-v2/reference/system-catalog/). For the `V$<TABLE>_STAT` created for each user TAG table, see [Statistics by time and distance axis](/dbms-v2/tables/tag/query-analysis/#tag-stat-axis-schema).

## Contents {#contents}

<details><summary>Expand the full list by view name</summary>

* [V$INSERT_RESULT](#vinsert-result)
* [V$INSERT_ERRORS](#vinsert-errors)
* [V$INSERT_ERROR_SUMMARY](#vinsert-error-summary)
* [Sessions and system](#sessionsystem)
  * [V$PROPERTY](#vproperty)
  * [V$SESSION](#vsession)
  * [V$SESMEM](#vsesmem)
  * [V$SESSTAT](#vsesstat)
  * [V$SESTIME](#vsestime)
  * [V$SYSMEM](#vsysmem)
  * [V$SYSSTAT](#vsysstat)
  * [V$SYSTIME](#vsystime)
  * [V$STMT](#vstmt)
  * [V$VERSION](#vversion)
  * [V$DATABASES](#vdatabases)
  * [V$DATABASE_OPERATIONS](#vdatabase_operations)
  * [V$NEO\_SESSION](#vneo_session)
  * [V$NEO\_STMT](#vneo_stmt)
* [Search indexes and IVF memory](#search-status)
  * [V$TEXT_INDEXES](#vtext_indexes)
  * [V$VECTOR_INDEXES](#vvector_indexes)
  * [V$VECTOR_IVF_MEMORY](#vvector_ivf_memory)
* [PVO statement cache](#pvo-statement-cache)
  * [V$PVO\_CACHE\_STAT](#vpvo_cache_stat)
  * [V$PVO\_CACHE\_LIST](#vpvo_cache_list)
* [Storage and cache](#storage)
  * [V$STORAGE](#vstorage)
  * [V$STORAGE\_MOUNT\_DATABASES](#vstorage_mount_databases)
  * [V$CACHE](#vcache)
  * [V$CACHE\_OBJECTS](#vcache_objects)
  * [V$STORAGE\_DC\_TABLESPACES](#vstorage_dc_tablespaces)
  * [V$STORAGE\_DC\_TABLESPACE\_DISKS](#vstorage_dc_tablespace_disks)
  * [V$STORAGE\_DC\_DWFILES](#vstorage_dc_dwfiles)
  * [V$STORAGE\_DC\_PAGECACHE](#vstorage_dc_pagecache)
  * [V$STORAGE\_DC\_PAGECACHE\_LRU\_LST](#vstorage_dc_pagecache_lru_lst)
  * [V$STORAGE\_USAGE](#vstorage_usage)
  * [V$STORAGE\_TABLES](#vstorage_tables)
* [LOG tables and disk columns](#log-table)
  * [V$STORAGE\_DC\_TABLES](#vstorage_dc_tables)
  * [V$STORAGE\_DC\_TABLES\_STAT](#vstorage_dc_tables_stat)
  * [V$STORAGE\_DC\_TABLE\_COLUMNS](#vstorage_dc_table_columns)
  * [V$STORAGE\_DC\_TABLE\_COLUMN\_PARTS](#vstorage_dc_table_column_parts)
  * [V$STORAGE\_DC\_TABLE\_INDEXES](#vstorage_dc_table_indexes)
* [LSM indexes](#lsmlog-structured-merge-index)
  * [V$STORAGE\_DC\_LSMINDEX\_LEVEL\_PARTS](#vstorage_dc_lsmindex_level_parts)
  * [V$STORAGE\_DC\_LSMINDEX\_LEVEL\_PARTS\_CACHE](#vstorage_dc_lsmindex_level_parts_cache)
  * [V$STORAGE\_DC\_LSMINDEX\_LEVELS](#vstorage_dc_lsmindex_levels)
  * [V$STORAGE\_DC\_LSMINDEX\_FILES](#vstorage_dc_lsmindex_files)
  * [V$STORAGE\_DC\_LSMINDEX\_AGER\_JOBS](#vstorage_dc_lsmindex_ager_jobs)
* [Shared VOLATILE and LOOKUP space](#volatile-table)
  * [V$STORAGE\_DC\_VOLATILE\_TABLE](#vstorage_dc_volatile_table)
* [TAG tables and cache](#tag-table)
  * [V$STORAGE\_TAG\_TABLES](#vstorage_tag_tables)
  * [V$STORAGE\_TAG\_CACHE](#vstorage_tag_cache)
  * [V$STORAGE\_TAG\_CACHE\_BASE](#vstorage_tag_cache_base)
  * [V$STORAGE\_TAG\_CACHE\_OBJECTS](#vstorage_tag_cache_objects)
  * [V$STORAGE\_TAG\_TABLE\_FILES](#vstorage_tag_table_files)
  * [V$STORAGE\_TAG\_INDEX](#vstorage_tag_index)
* [TAG interval aggregation](#tag-rollup)
  * [V$ROLLUP](#vrollup)
* [License](#license)
  * [V$LICENSE\_INFO](#vlicense_info)
* [Mutex waits](#mutex)
  * [V$MUTEX](#vmutex)
  * [V$MUTEX\_WAIT\_STAT](#vmutex_wait_stat)
* [Cluster status and replication](#cluster)
  * [V$NODE\_STATUS](#vnode_status)
  * [V$DDL\_INFO](#vddl_info)
  * [V$REPLICATION](#vreplication)
  * [V$REPL\_SENDER](#vrepl_sender)
  * [V$REPL\_SENDER\_META](#vrepl_sender_meta)
  * [V$REPL\_RECEIVER](#vrepl_receiver)
  * [V$REPL\_RECEIVER\_META](#vrepl_receiver_meta)
  * [V$REPL\_READER](#vrepl_reader)
  * [V$REPL\_READER\_META](#vrepl_reader_meta)
  * [V$REPL\_WRITER](#vrepl_writer)
  * [V$REPL\_WRITER\_META](#vrepl_writer_meta)
* [View lists, retention and authentication](#others)
  * [V$TABLES](#vtables)
  * [V$COLUMNS](#vcolumns)
  * [V$RETENTION\_JOB](#vretention_job)
  * [V$USER\_AUTH\_KEYS](#vuser_auth_keys)

</details>

## Load diagnostics {#insert-errors}

See [status and next steps](/dbms-v2/sql/syntax/validate/#apply) for validation and applied rows.

{{< dbms_since "v9.0.0" >}}

Read the latest `VALIDATE` or `ON ERROR IGNORE` diagnostics on the same physical connection, even after closing the validation result. Source positions, columns, values and conflict details can be NULL when unavailable or inapplicable.

| Situation | How to interpret it |
|---|---|
| You just validated a file. | `EXECUTION_MODE=VALIDATE` with `APPLY_STATUS=NOT_APPLIED` means that validation wrote no rows. `STATUS=VALID` indicates a pass. `INVALID` means at least one row was rejected. |
| Only valid rows were saved. | If `PARTIAL_SUCCESS` and `COMMITTED` appear together, successful rows have committed. [Prepare only the rejected rows](/dbms-v2/ingestion/retry/) for retry. |
| The query returns no rows or shows an earlier target. | Verify that you used the same physical connection and that the previous load method records diagnostics. A regular load can leave earlier diagnostics in place. |
| An Appender reported an error. | The SQL load views do not automatically record Appender errors. Check [Append success and failure counts and error callbacks](/dbms-v2/ingestion/append/). |

`INSERT_ERROR_PREVIEW` controls whether a preview of invalid input is visible. Diagnostic counts are collected separately. Before reusing a connection, save what you need and review [Clearing session diagnostics](/dbms-v2/sql/syntax/system-session-alter-syntax/#insert-preview).

```sql
SELECT EXECUTION_ID, EXECUTION_MODE, OPERATION, TARGET_TABLE, TABLE_TYPE,
       STATUS, APPLY_STATUS, SELECT_ROWS, VALID_ROWS, INSERTED_ROWS,
       READ_REJECTED, TARGET_REJECTED, REJECTED_ROWS,
       STORED_ERRORS, OMITTED_ERRORS, FATAL_ERROR_CODE, FATAL_MESSAGE
FROM V$INSERT_RESULT;

SELECT ERROR_STAGE, COLUMN_NAME, REASON, ERROR_COUNT
FROM V$INSERT_ERROR_SUMMARY
ORDER BY ERROR_COUNT DESC, REASON;

SELECT ERROR_NO, SOURCE, START_LINE, SOURCE_ROW, SELECT_ROW,
       ERROR_STAGE, SOURCE_COLUMN, COLUMN_NAME, COLUMN_TYPE,
       REASON, MESSAGE, HINT
FROM V$INSERT_ERRORS
ORDER BY ERROR_NO LIMIT 20;
```

After validation, `SELECT_ROWS = VALID_ROWS + TARGET_REJECTED`. The total number rejected is `REJECTED_ROWS = READ_REJECTED + TARGET_REJECTED`. Rows rejected while reading the input do not appear in SELECT output.

In the [five-row sensor CSV exercise](/dbms-v2/ingestion/validate-load/#locate), one row fails while reading. Of the remaining four, one exceeds the LABEL length and one duplicates a key. That leaves two valid rows and three rejections in total. Find the first line of a source record with `START_LINE`. For a read error, that line can be available even when `SELECT_ROW` is NULL.

### V$INSERT_RESULT {#vinsert-result}

| Column | Type | Description |
|---|---|---|
| EXECUTION_ID | LONG | Execution number within this connection |
| TARGET_TABLE | VARCHAR | Target tables |
| TABLE_TYPE | VARCHAR | Target table type |
| STATUS | VARCHAR | Statement outcome |
| APPLY_STATUS | VARCHAR | Status of changes applied to the target |
| SELECT_ROWS | LONG | Rows passed to target checks |
| INSERTED_ROWS | LONG | Rows successfully inserted before the operation stopped |
| READ_REJECTED | LONG | Reader rejections |
| TARGET_REJECTED | LONG | Target rejections |
| STORED_ERRORS | LONG | Number of error details retained |
| OMITTED_ERRORS | LONG | Error details omitted because the limit was reached |
| FATAL_ERROR_CODE | INTEGER | Error number that stopped execution, or NULL if none |
| FATAL_MESSAGE | VARCHAR | Message for the error that stopped execution |
| EXECUTION_MODE | VARCHAR | VALIDATE / LOAD |
| OPERATION | VARCHAR | COPY_FROM / INSERT_SELECT |
| VALID_ROWS | LONG | Rows passing validation or inserted during load |
| REJECTED_ROWS | LONG | Total rejections |

### V$INSERT_ERRORS {#vinsert-errors}

| Column | Type | Description |
|---|---|---|
| EXECUTION_ID | LONG | Execution number within this connection |
| ERROR_NO | LONG | Error sequence number |
| ERROR_STAGE | VARCHAR | READ / CONVERT / CONSTRAINT / INSERT |
| SOURCE | VARCHAR | Source path or identifier |
| SOURCE_ROW | LONG | Record number starting at 0 and continuing across files |
| START_LINE | LONG | First physical line in this file, from 1 |
| SELECT_ROW | LONG | One-based position in SELECT output. NULL for read errors. |
| SOURCE_COLUMN | VARCHAR | Source column name |
| COLUMN_NAME | VARCHAR | Affected column |
| COLUMN_TYPE | VARCHAR | Column type |
| COLUMN_INDEX | INTEGER | CSV field or SELECT position, from 1 |
| ERROR_CODE | INTEGER | Error numbers |
| SQLSTATE | VARCHAR | SQLSTATE |
| REASON | VARCHAR | Reason category |
| MESSAGE | VARCHAR | Error message |
| HINT | VARCHAR | Suggested correction |
| VALUE_KIND | VARCHAR | Value category, distinguishes EMPTY from NULL |
| VALUE_LENGTH | LONG | Input length in bytes if known |
| VALUE_PREVIEW | VARCHAR | Optional input preview |
| TRUNCATED | INTEGER | 1 for a truncated preview |
| DUPLICATE_SOURCE | VARCHAR | INPUT / TARGET |
| CONFLICT_SELECT_ROW | LONG | First accepted conflicting input position |

### V$INSERT_ERROR_SUMMARY {#vinsert-error-summary}

| Column | Type | Description |
|---|---|---|
| EXECUTION_ID | LONG | Execution number within this connection |
| ERROR_STAGE | VARCHAR | READ / CONVERT / CONSTRAINT / INSERT |
| COLUMN_NAME | VARCHAR | Affected column |
| REASON | VARCHAR | Reason category |
| ERROR_COUNT | LONG | Rejections in the group |

The first 1,000 rejected rows retain their details. With 1,001 rejections, the details omit one row, but processing and counts by cause continue. New groups beyond 1,024 are combined under OTHER. See `V$INSERT_RESULT.REJECTED_ROWS` for the total.

[STATUS / APPLY_STATUS](/dbms-v2/sql/syntax/validate/#apply) · [ALTER SESSION](/dbms-v2/sql/syntax/system-session-alter-syntax/#insert-preview) · [REASON](/dbms-v2/files/read/troubleshooting/#load-errors)

## Sessions and system {#sessionsystem}
### V$PROPERTY {#vproperty}
---

Check [setting names and effective values](/dbms-v2/reference/configuration/). For BOOLEAN settings, current values may appear as `TRUE` or `FALSE`, and `MIN` and `MAX` may be NULL. These columns alone do not determine [whether a setting can change online](/dbms-v2/reference/configuration/configuration/#dynamic-keys).

| Column name | Description |
| ----- | ------------ |
| NAME | Property name |
| VALUE | Property value |
| TYPE | Data type |
| DEFLT | Default value |
| MIN | Minimum permitted setting |
| MAX | Maximum permitted setting |

### V$SESSION {#vsession}
---

Read one row per connection. `CLOSED=0` indicates an open connection. Match it to `SESS_ID` in [V$STMT](#vstmt) to see whether it is currently running a statement. Check timeouts in [Compare server and connection settings](/dbms-v2/reference/system-catalog/virtual/#vsession).

| Column name | Description |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| HOSTNAME (Cluster Only) | Host name for the session connection |
| ID | Session identifier |
| CLOSED | Whether the connection is closed |
| USER_ID | User identifier |
| LOGIN_TIME | Connection time |
| CLIENT_TYPE | Connected client type |
| USER_NAME | Username |
| CURRENT_DB_ID | Current logical database identifier for the session |
| CURRENT_DB_NAME | Current database name for the session |
| USER_IP | User IP address |
| `SQL_LOGGING` | SQL trace logging bitmask for the session. It initially inherits the server setting (default `11`). See [SET SQL_LOGGING](/dbms-v2/sql/syntax/system-session-alter-syntax/#set-sql_logging). |
| SHOW_HIDDEN_COLS | Whether SELECT displays hidden columns |
| FEEDBACK_APPEND_ERROR | Setting for forwarding Append errors to the client |
| DEFAULT_DATE_FORMAT | Default format for DATETIME input |
| AUTH_USER_NAME | Username used for authentication |
| TIMEZONE | Name of the time zone applied to the session |
| TIMEZONE_OFFSET | Current time zone offset from UTC in seconds. For example, `+0900` is 32400. |
| STANDARD_CONFORMING_STRINGS | {{< dbms_since "v9.0.0" >}} Preserve backslashes in strings |
| DETAILED_ERRORS | {{< dbms_since "v9.0.0" >}} Report detailed error positions |
| MAX_QPX_MEM | Maximum memory available for query execution |
| IDLE_TIMEOUT | Idle connection timeout in seconds. 0 disables the timeout. |
| QUERY_TIMEOUT | Query execution and response wait timeout in seconds. 0 disables the timeout. |
| DDL_LOCK_TIMEOUT (Standard Only) | DDL lock wait timeout in seconds. `0` returns an error immediately on conflict. |
| TRANSACTION_BUSY_TIMEOUT_MS | {{< dbms_version_status "unsupported" "v9.0.0" >}} Write lock wait time in milliseconds in 8.7. |

See [Write locks and retries in 8.7 and 9.0](/dbms-v2/tables/transaction/locking-conflict-timeout/) to distinguish the older millisecond setting from the current timeout in seconds.

### V$SESMEM {#vsesmem}
---

Displays session memory information.

| Column name | Description |
| ----- | ----------- |
| SID | Session identifier |
| ID | Memory manager identifier |
| USAGE | Memory in use |

### V$SESSTAT {#vsesstat}
---

Displays session statistics.

| Column name | Description |
| ----- | --------- |
| SID | Session identifier |
| ID | Statistic identifier |
| VALUE | Value of the statistic |

### V$SESTIME {#vsestime}
---

Displays session timing information.

`ACCUM_MSEC` and `MAX_MSEC` are `DOUBLE` values in milliseconds.

| Column name | Description |
| ---------- | -------------- |
| SID | Session identifier |
| ID | Operation identifier |
| ACCUM_MSEC | Accumulated time |
| MAX_MSEC | Maximum time per operation |

### V$SYSMEM {#vsysmem}
---

Displays system memory information.

| Column name | Description |
| --------- | ------------ |
| ID | Memory manager identifier |
| NAME | Memory manager name |
| USAGE | Current usage |
| MAX_USAGE | Peak memory use recorded |

### V$SYSSTAT {#vsysstat}
---

Displays system statistics.

| Column name | Description |
| ----- | --------- |
| ID | Statistic identifier |
| NAME | Statistic name |
| VALUE | Value of the statistic |

### V$SYSTIME {#vsystime}
---

Displays system timing information.

`ACCUM_MSEC`, `AVG_MSEC`, `MIN_MSEC`, and `MAX_MSEC` are `DOUBLE` values in milliseconds.

| Column name | Description |
| ---------- | -------------- |
| ID | Operation identifier |
| NAME | Operation name |
| ACCUM_MSEC | Accumulated time |
| AVG_MSEC | Average time per operation |
| MIN_MSEC | Minimum time per operation |
| MAX_MSEC | Maximum time per operation |
| COUNT | Execution count |

### V$STMT {#vstmt}
---

This view shows statement status by connection. `Execute in progress`, `Fetch in progress` and `Append in progress` are distinct operations. You may also see `Fetch prepared` when a statement is ready to fetch results. Use [Link sessions to statements](/dbms-v2/reference/system-catalog/virtual/#vstmt) to check status without displaying the SQL text.

| Column name | Description |
| ----------- | ----------------------------- |
| ID | Query identifier |
| SESS_ID | ID of the session executing the query |
| STATE | Query status |
| RECORD_SIZE | Result row size for a running SELECT |
| QUERY | Query statement |

### V$VERSION {#vversion}
---

Displays Machbase version information.

| Column name | Description |
| ------------------------- | ---------------------------------------- |
| BINARY_DB_MAJOR_VERSION | Database major version |
| BINARY_DB_MINOR_VERSION | Database minor version |
| BINARY_META_MAJOR_VERSION | META major version |
| BINARY_META_MINOR_VERSION | META minor version |
| BINARY_CM_MAJOR_VERSION | Client (Communication Level) major version |
| BINARY_CM_MINOR_VERSION | Client (Communication Level) minor version |
| BINARY_SIGNATURE | Version name of the database server binary |
| FILE_DB_MAJOR_VERSION | File DB major version |
| FILE_DB_MINOR_VERSION | File DB major version |
| FILE_META_MAJOR_VERSION | File META major version |
| FILE_META_MINOR_VERSION | File META minor version |
| FILE_CM_MAJOR_VERSION | File Client (Communication Level) major version |
| FILE_CM_MINOR_VERSION | File Client (Communication Level) minor version |
| FILE_CREATE_TIME | File creation time |
| EDITION | Machbase edition |
| TX_SAVEPOINTS | {{< dbms_since "v9.0.0" >}} Savepoint support. 1 for Standard and 0 for Cluster. |

Verify the binary and installed edition in [Version information](/dbms-v2/reference/system-catalog/virtual/#vversion). `TX_SAVEPOINTS` indicates support. It does not count active savepoints.

### V$DATABASES {#vdatabases}
---

Displays the status of logical active databases and mounted databases. `DATABASE_ID` is a logical catalog identifier and differs from the physical `TABLESPACE_ID`.

| Column name | Description |
|-----------|------|
| DATABASE_ID | Logical database identifier |
| TABLESPACE_ID | Physical tablespace identifier |
| SOURCE_DATABASE_ID | Identifier of the source database for the mounted backup |
| NAME | Database name or mounted alias |
| KIND | `ACTIVE` or `MOUNTED` |
| ACCESS_MODE | `READ_WRITE` or `READ_ONLY` |
| CAN_USE | Whether the database can be selected with `USE` |
| STATE | Lifecycle state |
| IS_DEFAULT | Whether this is the default `MACHBASEDB` |

```sql
SELECT database_id, name, kind, access_mode, can_use, state, is_default
  FROM v$databases
 ORDER BY database_id;
```

### V$DATABASE_OPERATIONS {#vdatabase_operations}
---

Displays database lifecycle operation status and errors.

| Column name | Description |
|-----------|------|
| OPERATION_ID | Operation identifier |
| OPERATION_TYPE | Operation type (`CREATE`, `ALTER`, `DROP`, `BACKUP`, `RESTORE`, `MOUNT`, `UMOUNT`) |
| DATABASE_ID | Target logical database identifier |
| DATABASE_NAME | Target database name |
| STATE | Operation state |
| LAST_ERROR | Failure cause |
| CREATED_AT | Creation timestamp |
| UPDATED_AT | Last update timestamp |

```sql
SELECT operation_id, database_name, state, last_error
  FROM v$database_operations
 ORDER BY operation_id DESC;
```

### V$NEO_SESSION {#vneo_session}
---

Displays session status for Neo protocol clients.

| Column name | Description |
| -- | -- |
| ID | Session identifier |
| USER_ID | User identifier |
| USER_NAME | Username |
| STMT_COUNT | Statement count in the session |
| DISCONN_FLAG | Disconnect flag |

### V$NEO_STMT {#vneo_stmt}
---

Displays statement status for Neo protocol clients.

| Column name | Description |
| -- | -- |
| ID | Statement identifier |
| SESS_ID | Session identifier |
| STATE | Statement state |
| QUERY | Statement text |
| APPEND_SUCCESS_CNT | Append success count |
| APPEND_FAILURE_CNT | Append failure count |

## Search indexes and IVF memory {#search-status}

{{< dbms_since "v9.0.0" >}}

See [Search index columns and status in Standard Edition](/dbms-v2/reference/system-catalog/search-indexes/). Ordinary B-tree and KEYWORD indexes are absent from these search views. Distinguish index readiness from the access path chosen for the current query.

### V$TEXT_INDEXES {#vtext_indexes}

Immediately after you create a BM25 index, the published generation may differ from the generation being built.

| Column | Item to check |
|---|---|
| DATABASE_ID, DATABASE_NAME, USER_ID | Database and owner |
| TABLE_ID, TABLE_NAME, COLUMN_NAME, INDEX_ID, INDEX_NAME | Source table, column and search index |
| STATE, ANALYZER | Current state and analyzer |
| ACTIVE_GENERATION, BUILD_GENERATION | Generation available to searches and generation under construction |
| ERROR_CODE, LAST_ERROR | Latest error number and message |

[Check text indexes](/dbms-v2/reference/system-catalog/search-indexes/#vtext_indexes)

### V$VECTOR_INDEXES {#vvector_indexes}

Check the gap between `COMMITTED_SEQ` and `INDEXED_SEQ`, then compare it with the actual number of vector rows awaiting indexing.

| Column | Item to check |
|---|---|
| DATABASE_ID, DATABASE_NAME, USER_ID | Database and owner |
| TABLE_ID, TABLE_NAME, COLUMN_NAME, INDEX_ID, INDEX_NAME | Source table, column and index |
| INDEX_TYPE, METRIC, DIMENSIONS, PRECISION | HNSW or IVF, distance metric and vector definition |
| STATE, ACTIVE_GENERATION, BUILD_GENERATION | State, available generation and generation under construction |
| COMMITTED_SEQ, INDEXED_SEQ | Committed change sequence and sequence applied to the index |
| PENDING_VECTOR_ROWS, PENDING_VECTOR_BYTES | Pending vector row count and original size in bytes |
| SEGMENT_COUNT, REGISTERED_FILE_BYTES, DISK_BYTES | Segment count and logical sizes of registered and owned files |
| MEMORY_BYTES, PEAK_BYTES | Current memory use and peak concurrent usage per index |
| LIST_COUNT, PROBE_COUNT, BUILD_PHASE, PROCESSED_ROWS | IVF list and probe counts, current build phase and rows processed |
| ERROR_CODE, LAST_ERROR | Failure number and message |

[New documents are missing despite READY status](/dbms-v2/reference/system-catalog/search-indexes/#vvector_indexes)

### V$VECTOR_IVF_MEMORY {#vvector_ivf_memory}

Inspect server-wide IVF resources. TOTAL is the overall limit and already includes the individual pools.

| Column | Item to check |
|---|---|
| POOL, LIMIT_BYTES | Limits for TOTAL, BUILD, CACHE and SEARCH |
| MEMORY_BYTES, PEAK_BYTES | Current and peak memory use |
| OWNER_COUNT, ACTIVE_COUNT | Count of objects that own memory and active count by pool |
| RESERVED_BYTES, RETIRED_BYTES | Reserved memory and memory retained after completion |

[Diagnose memory by pool](/dbms-v2/reference/system-catalog/search-indexes/#ivf-memory) · [Server IVF budget](/dbms-v2/reference/configuration/configuration/#vector_ivf_memory_limit)

## PVO statement cache {#pvo-statement-cache}
Displays global PVO Statement Cache status, available only in Standard Edition.

Use [PVO settings and status](/dbms-v2/reference/configuration/pvo-cache/#checking-cache-settings) to compare global totals and handles per statement. This cache does not store query result rows.

### V$PVO_CACHE_STAT {#vpvo_cache_stat}
---

Displays overall PVO Statement Cache statistics.

| Column name | Description |
| -- | -- |
| CACHE_ENTRY_COUNT | Number of SQL entries stored in cache |
| CACHE_HANDLE_COUNT | Total number of cached plans (handles) for all SQL statements |
| CACHE_MEMORY_USAGE | Current cache memory usage |
| CACHE_MAX_MEMORY_SIZE | Configured cache memory limit |
| CACHE_MAX_PLANS_PER_SQL | Maximum plans per SQL statement |
| CACHE_MAX_SQL_ENTRIES | Maximum SQL entries allowed (0 = unlimited) |
| CACHE_SHARD_COUNT | Number of cache shards |
| CACHE_HIT | Cache hit count |
| CACHE_MISS | Cache miss count |
| SINGLEFLIGHT_WAIT | Times a plan waited for another build of the same SQL |
| BUILD_COUNT | Plan build attempts |
| BUILD_FAIL | Plan build failures |
| INVALIDATE_COUNT | Invalidated plans |
| EVICT_COUNT | Cache evictions due to memory and other limits |
| FLUSH_COUNT | Explicit or internal flush count |

### V$PVO_CACHE_LIST {#vpvo_cache_list}
---

Displays details for each SQL statement stored in PVO Statement Cache.

| Column name | Description |
| -- | -- |
| TOUCH_TIME | Last access time |
| USER_ID | ID of the user who owns the SQL statement |
| QUERY | Original SQL text |
| DEFAULT_DATE_FORMAT | Date format at execution time |
| TIMEZONE_OFFSET | Time zone offset at execution time |
| SHOW_HIDDEN_COLS | Whether hidden columns are shown |
| QUERY_PARALLEL_FACTOR | Parallel execution factor |
| HANDLE_COUNT | Number of cached plans (handles) |
| BUSY_COUNT | Number of handles currently in use |
| HIT_COUNT | Cache hit count |
| BUILD_IN_PROGRESS | Whether a build is in progress |

## Storage and cache {#storage}
### V$STORAGE {#vstorage}
---

This view summarizes sizes of table, index, DW and TAG partition files. Check [file system utilization](#vstorage_usage) and [sizes by table](#vstorage_tables) separately. The sum of these four categories cannot determine [total DBS usage in Express](/dbms-v2/troubleshooting/express-3038/).

| Column name | Description |
| ------------------------- | ------------------------------------ |
| DC_TABLE_FILE_SIZE | Total capacity of disk column data |
| DC_INDEX_FILE_SIZE | Total capacity of index file data |
| DC_TABLESPACE_DWFILE_SIZE | Total capacity of DWFILE for all column data |
| DC_KV_TABLE_FILE_SIZE | Total data file size of TAGDATA partition tables |

### V$STORAGE_MOUNT_DATABASES {#vstorage_mount_databases}
---

This view describes the mounted backup image. See [Check the mount alias and backup period](/dbms-v2/reference/system-catalog/vstorage-mount/) to choose `MOUNTDB` and read the mounted backup instead of the source database.

| Column name | Description |
| ----------------- | ---------------------- |
| NAME | Mounted database name |
| PATH | Backup file location |
| BACKUP_TBSID | Backup database tablespace identifier |
| BACKUP_SCN | SCN at backup time. Distinguish it from the logical database ID. |
| MOUNTDB | Database alias assigned by MOUNT |
| DB_BEGIN_TIME | Start time of the backed-up data |
| DB_END_TIME | End time of the backed-up data |
| BACKUP_BEGIN_TIME | Start time of the backup operation |
| BACKUP_END_TIME | End time of the backup operation |
| FLAG | Property flag |

### V$CACHE {#vcache}
---

Displays aggregate information about objects that cache results read by the Storage Manager.

| Column name | Description |
| --------- | ---------------- |
| OBJ_COUNT | Current number of result set cache objects |

### V$CACHE_OBJECTS {#vcache_objects}
---

Displays each object that caches results read from the storage system.

| Column name | Description |
| --------- | -------------- |
| OID | Object identifier |
| REF_COUNT | Reference count |
| FLAG | (Internal server use flag) |

### V$STORAGE_DC_TABLESPACES {#vstorage_dc_tablespaces}
---

Displays storage system tablespace information.

| Column name | Description |
| ---------- | ---------------------------- |
| NAME | Tablespace name |
| ID | Tablespace identifier |
| FLAG | Flag indicating tablespace property |
| REF_COUNT | Tablespace reference count |
| DISK_COUNT | Tablespace disk count |

### V$STORAGE_DC_TABLESPACE_DISKS {#vstorage_dc_tablespace_disks}
---

Displays storage system tablespace information.

| Column name | Description |
| ------------------ | ------------------- |
| NAME | Disk name |
| ID | Disk identifier |
| TABLESPACE_ID | Disk tablespace identifier |
| PATH | Disk path |
| IO_THREAD_COUNT | I/O thread count |
| IO_JOB_COUNT | I/O job count |
| VIRTUAL_DISK_COUNT | Virtual disk count |

### V$STORAGE_DC_DWFILES {#vstorage_dc_dwfiles}
---

Displays doublewrite (DW) files managed by the storage system.

| Column name | Description |
| -------------------- | ----------------------- |
| TBS_ID | Tablespace identifier |
| DISK_ID | Disk identifier |
| FILE | File path |
| TABLE_ID | Table identifier |
| COLUMN_ID | Column identifier |
| PARTITION_ID | Partition identifier |
| PAGE_ID | Page identifier |
| DISK_OFFSET | Disk offset |
| DISK_IMAGE_SIZE | Disk image size |
| HEAD_CRC32CODE_IMAGE | CRC32 code for the head image |
| TAIL_CRC32CODE_IMAGE | CRC32 code for the tail image |
| CRC32CODE_PAGE | CRC32 code for the page |
| HEAD_TIMESTAMP_PAGE | Timestamp for the first page |
| TAIL_TIMESTAMP_PAGE | Timestamp for the last page |

### V$STORAGE_DC_PAGECACHE {#vstorage_dc_pagecache}
---

Displays the page cache managed by the storage system.

| Column name | Description |
| ------------ | ---------------------- |
| MAX_MEM_SIZE | Maximum page cache memory |
| CUR_MEM_SIZE | Current page cache memory |
| PAGE_CNT | Number of cached pages |
| CHECK_TIME | Check time |

### V$STORAGE_DC_PAGECACHE_LRU_LST {#vstorage_dc_pagecache_lru_lst}
---

Displays the LRU list of the page cache managed by the storage system.

| Column name | Description |
| ------------ | ------------------- |
| SIZE | Page size |
| REF_CNT | Reference count |
| PARTITION_ID | Partition identifier |
| OFFSET | Page cache offset |
| OBJECT_ID | Object identifier |
| LEVEL | Partition level |

### V$STORAGE_USAGE {#vstorage_usage}
---

Shows usage on the file system containing `DBS_PATH`. Use [Compare usage and settings](/dbms-v2/reference/system-catalog/virtual/#vstorage_usage) to check whether `DISK_USED_RATIO_CAP` applies.

| Column name | Description |
| ----------- | ------------------------------------------------------ |
| TOTAL_SPACE | Total capacity of the file system containing the data directory (MiB) |
| USED_SPACE | Space in use on that file system (MiB) |
| USED_RATIO | Space used (%) |
| RATIO_CAP | Reaching the limit can suspend ingestion and index builds. A setting of 0 disables the limit and appears as 100 here. |

### V$STORAGE_TABLES {#vstorage_tables}
---

Displays table details.

| Column name | Description |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ID | Table identifier |
| TABLESPACE_ID | Physical tablespace identifier. Use it with ID to distinguish storage locations. |
| TYPE | Table type<br>Persistent — LOG and TAG tables<br>Volatile — VOLATILE tables<br>Key-Value — auxiliary TAG tables |
| STATUS | Current state<br>Creating... — CREATE TABLE in progress<br>Normal — operating normally<br>Predrop — DROP TABLE accepted<br>Dropping... — DROP TABLE in progress<br>Dropped — DROP TABLE completed<br>Mounted — backup loaded using MOUNT |
| STORAGE_USAGE | Storage occupied by the table |

## LOG tables and disk columns {#log-table}
### V$STORAGE_DC_TABLES {#vstorage_dc_tables}
---

Displays internal information about LOG tables.

| Column name | Description |
| -------------------- | ------------------------------------------ |
| ID | Table identifier |
| TABLESPACE_ID | Tablespace identifier |
| CREATE_SCN | System Change Number at time of creation |
| UPDATE_SCN | System Change Number at time of most recent update |
| DDL_REF_COUNT | Number of sessions referencing the table during DDL execution |
| BEGIN_RID | Minimum table RID |
| END_RID | Last row ID of table + 1 |
| BEGIN_META_RID | ID at the start of metadata recording |
| END_META_RID | ID at the end of metadata recording |
| END_SYNC_RID | Last row ID recorded on disk + 1 |
| FLAG | Flag indicating table property |
| COLUMN_COUNT | Table column count |
| INDEX_COUNT | Table index count |
| INDEX_MIN_END_RID | Last RID recorded in index + 1 |
| LAST_ARRIVAL_TIME | Last recorded \_arrival_time value |
| LAST_CHECKPOINT_TIME | Last checkpoint time |
| TYPE | Table Type |

### V$STORAGE_DC_TABLES_STAT {#vstorage_dc_tables_stat}
---

Displays internal information about LOG tables.

| Column name | Description |
| ------------- | ----------- |
| TABLESPACE_ID | Tablespace identifier |
| TABLE_ID | Table identifier |
| COUNT | Record count |
| COLUMN_ID | Column identifier |

### V$STORAGE_DC_TABLE_COLUMNS {#vstorage_dc_table_columns}
---

Displays column information for LOG tables.

| Column name | Description |
| ------------------------- | ------------------------------- |
| TABLE_ID | Table identifier |
| TABLESPACE_ID | Tablespace identifier |
| ID | Column identifier |
| FLAG | Property flag |
| SIZE | Column data size |
| PARTITION_VALUE_COUNT | Maximum values per partition |
| PAGE_VALUE_COUNT | Maximum values per page |
| CACHE_VALUE_COUNT | Maximum number of cached values |
| MINMAX_CACHE_SIZE | Maximum MIN/MAX cache size for column partitions |
| CUR_APPEND_PARTITION_ID | Identifier of the partition currently receiving input |
| CUR_CACHE_PARTITION_COUNT | Number of partitions with data in the current cache |
| CUR_MINMAX_CACHE_SIZE | Current MIN/MAX cache size |
| END_RID_FOR_DEFAULT_VALUE | Rows with a RID below this value use the column default. |
| DISK_FILE_SIZE | Total size of all partition data files for this column |
| MEMORY_TOTAL_SIZE | Memory in use by the table |
| MEMORY_ALLOC_SIZE | Memory allocated to the table |

### V$STORAGE_DC_TABLE_COLUMN_PARTS {#vstorage_dc_table_column_parts}
---

Displays column partitions for LOG tables.

| Column name | Description |
| ----------------------------- | ---------------------------------------------------------------------------------- |
| TABLE_ID | Table identifier |
| TABLESPACE_ID | Tablespace identifier |
| COLUMN_ID | Column identifier |
| ID | Partition identifier |
| FLAG | Flag indicating column property |
| BEGIN_RID | Minimum RID stored in the partition |
| END_RID | Last RID stored in partition |
| END_SYNC_RID | Last RID with a completed SYNC.<br>Data with a RID greater than the starting RID and less than the last SYNC RID is in the partition file. |
| MIN_TIME | First insert time for the column partition |
| MAX_TIME | Last insert time for the column partition |
| MAX_VALUE_COUNT_PER_PARTITION | Maximum values per partition |
| MAX_VALUE_COUNT_PER_PAGE | Maximum values per page |
| MAX_PAGE_COUNT | Maximum pages per partition |
| PAGE_SIZE | Size of pages in the column partition |
| PAGE_COUNT | Number of pages created in the current column partition |
| COMPRESS_RATIO | Column partition compression ratio. If it is 0, data compression has not been performed yet. |
| DISK_FILENAME | Partition file name |
| EXTERNAL_PART_SIZE | Size of the external partition file used for large values |
| MIN_VALUE | Minimum column partition value |
| MAX_VALUE | Maximum column partition value |

### V$STORAGE_DC_TABLE_INDEXES {#vstorage_dc_table_indexes}
---

Displays indexes created on LOG tables.

| Column name | Description |
| -------------------- | ---------------------------- |
| TABLE_ID | Table identifier |
| TABLESPACE_ID | Tablespace identifier |
| ID | Index identifier |
| FLAG | Flag indicating index property |
| TABLE_BEGIN_RID | Minimum RID inserted into the table |
| TABLE_END_RID | Last table RID |
| BEGIN_RID | Minimum index RID |
| END_RID | Maximum index RID |
| END_SYNC_RID | Maximum RID written to the file + 1 |
| COLUMN_COUNT | Number of index columns |
| BEGIN_PART_ID | Identifier of the first index partition |
| END_PART_ID | Identifier of the last index partition |
| FLUSH_REQUEST_COUNT | Number of index partitions scheduled to be written to disk |
| MAX_KEY_SIZE | Maximum key size |
| INDEX_TYPE | Index type |
| DISK_FILE_SIZE | Total size of all partition files for the index |
| LAST_CHECKPOINT_TIME | Last checkpoint time |

## LSM indexes {#lsmlog-structured-merge-index}
### V$STORAGE_DC_LSMINDEX_LEVEL_PARTS {#vstorage_dc_lsmindex_level_parts}
---

Displays LSM index partition information.

| Column name | Description |
| -------------------------- | --------------------------------------- |
| TABLE_ID | Identifier of the table on which the index was created |
| TABLESPACE_ID | Tablespace identifier |
| INDEX_ID | Index identifier |
| LEVEL | Index partition LSM level |
| PARTITION_ID | Partition identifier |
| BEGIN_RID | Minimum RID inserted into the partition |
| END_RID | Maximum RID inserted into the partition + 1 |
| KEY_VALUE_COUNT | Number of key values inserted into the partition |
| KEY_VALUE_TABLE_SIZE | Size of pages storing key values |
| KEY_VALUE_TABLE_PAGE_COUNT | Number of pages storing key values |
| MIN_KEY_VALUE | Minimum key value |
| MAX_KEY_VALUE | Maximum key value |
| BITMAP_TABLE_SIZE | Total size of pages storing bitmap values |
| BITMAP_TABLE_PAGE_COUNT | Number of pages storing bitmap values |
| META_SIZE | Total size of pages storing metadata |
| META_PAGE_COUNT | Number of pages storing metadata |
| TOTAL_BUILD_MSEC | Total time to complete the partition |
| KEYVAL_BUILD_MSEC | Total time to complete the partition in KeyValue mode |
| BITMAP_BUILD_MSEC | Total time to complete the partition in Bitmap mode |

### V$STORAGE_DC_LSMINDEX_LEVEL_PARTS_CACHE {#vstorage_dc_lsmindex_level_parts_cache}
---

Displays LSM index partition cache information.

| Column name | Description |
| -------------------------- | --------------------------- |
| BEGIN_RID | Minimum RID inserted into the partition |
| BITMAP_TABLE_PAGE_COUNT | Number of pages storing bitmap values |
| BITMAP_TABLE_SIZE | Total size of pages storing bitmap values |
| END_RID | Maximum RID inserted into the partition + 1 |
| INDEX_ID | Index identifier |
| KEY_VALUE_COUNT | Number of key values inserted into the partition |
| KEY_VALUE_TABLE_PAGE_COUNT | Number of pages storing key values |
| KEY_VALUE_TABLE_SIZE | Size of pages storing key values |
| LEVEL | Index partition LSM level |
| MEMORY_SIZE | Memory usage |
| MEMORY_SIZE_RBTREE | Memory used by the red-black tree |
| META_PAGE_COUNT | Number of pages storing metadata |
| META_SIZE | Total size of pages storing metadata |
| PARTITION_ID | Partition identifier |
| TABLE_ID | Identifier of the table on which the index was created |
| TABLESPACE_ID | Tablespace identifier |

### V$STORAGE_DC_LSMINDEX_LEVELS {#vstorage_dc_lsmindex_levels}
---

Displays LSM index level information.

| Column name | Description |
| -------------- | ---------------------- |
| TABLE_ID | Table identifier |
| TABLESPACE_ID | Tablespace identifier |
| INDEX_ID | Index identifier |
| LEVEL | Level |
| BEGIN_RID | First partition RID |
| END_RID | Last partition RID + 1 |
| META_BEGIN_RID | RID at the start of metadata recording |
| META_END_RID | RID at the end of metadata recording |
| DELETE_END_RID | Maximum deleted RID + 1 |

### V$STORAGE_DC_LSMINDEX_FILES {#vstorage_dc_lsmindex_files}
---

Displays files that make up LSM indexes.

| Column name | Description |
| ------------ | --------------- |
| TABLE_ID | Table identifier |
| TABLESPACE_ID | Tablespace identifier |
| INDEX_ID | Index identifier |
| LEVEL | Index partition LSM level |
| PARTITION_ID | Partition identifier |
| BEGIN_RID | First partition RID |
| END_RID | Last partition RID + 1 |
| PATH | Index file location |

### V$STORAGE_DC_LSMINDEX_AGER_JOBS {#vstorage_dc_lsmindex_ager_jobs}
---

Displays job status for the ager responsible for LSM index deletion.

| Column name | Description |
| --------- | ------------------ |
| TABLE_ID | Table identifier |
| INDEX_ID | Index identifier |
| LEVEL | Index partition LSM level |
| BEGIN_RID | First partition RID |
| END_RID | Last partition RID + 1 |
| STATE | Index Ager status |

## Shared VOLATILE and LOOKUP space {#volatile-table}
### V$STORAGE_DC_VOLATILE_TABLE {#vstorage_dc_volatile_table}
---

VOLATILE and LOOKUP share a memory limit. You cannot calculate free memory from one table’s row count alone. Use [Check memory limits](/dbms-v2/tables/lookup/constraints-errors-troubleshooting/#error-lookup-memory-limit) to review usage by both types and their indexes.

| Column name | Description |
| ------------ | --------------------------- |
| MAX_MEM_SIZE | Memory tablespace limit in bytes |
| CUR_MEM_SIZE | Current memory tablespace usage in bytes |

## TAG tables and cache {#tag-table}
### V$STORAGE_TAG_TABLES {#vstorage_tag_tables}
---

Displays partitions of TAGDATA tables.

| Column name | Description |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ID | Table identifier |
| TABLE_BEGIN_RID | Table start RID |
| TABLE_END_RID | Table end RID |
| WRITE_END_RID | Last RID written to the data file |
| EXT_ROW_COUNT | Number of VARCHAR records written to external partitions |
| EXT_WRITE_COUNT | Number of VARCHAR records written to data files |
| DISK_INDEX_END_RID | End RID of the index on disk |
| MEMORY_INDEX_END_RID | Table end RID in the in-memory index |
| DELETE_MIN_DATE | Earliest timestamp targeted by DELETE ... BETWEEN ... |
| DELETE_MAX_DATE | Latest timestamp targeted by DELETE ... BETWEEN ... or DELETE ... BEFORE ... |
| INDEX_STATE | Current index build state<br>IDLE — build complete, waiting<br>PROGRESS — build in progress<br>IOWAIT — waiting for storage I/O<br>PENDING — waiting for a table read lock<br>SHUTDOWN — stopped while DELETE or DROP runs<br>ABNORMAL — abnormal termination |
| DELETE_STATE | Current DELETE state. DELETE runs only on request, so there is no IDLE state.<br>PROGRESS — deleting rows<br>IOWAIT — waiting for storage I/O<br>PENDING — waiting for a table read or write lock<br>SHUTDOWN — stopped, no DELETE in progress<br>ABNORMAL — abnormal termination |
| SAVE_STATE | Current table save state<br>IDLE — save complete, waiting<br>PROGRESS — saving<br>IOWAIT — waiting for storage I/O<br>PENDING — waiting for a table read lock<br>SHUTDOWN — stopped while DELETE or DROP runs<br>ABNORMAL — abnormal termination |
| VINDEX_STATE | Current VARCHAR index build state<br>IDLE — build complete, waiting<br>PROGRESS — build in progress<br>IOWAIT — waiting for storage I/O<br>PENDING — waiting for a table read lock<br>SHUTDOWN — stopped while DELETE or DROP runs<br>ABNORMAL — abnormal termination |

### V$STORAGE_TAG_CACHE {#vstorage_tag_cache}
---

Displays the cache used by TAGDATA partition tables.

| Column name | Description |
| ----------- | ------------------------ |
| POOL_ID | Cache pool identifier |
| CATEGORY | Category of cached object |
| USED_MEMORY | Size of memory in use |
| BLOCK_COUNT | Data cache count |
| CACHE_HIT | Data cache hit count |
| CACHE_MISS | Data cache miss count |
| FLUSHOUT | Number of page evictions due to data cache conflicts |
| COLD_READ | Data pages read directly from storage |
| MEMORY_WAIT | Number of waits for data memory due to cache conflicts |
| IO_WAIT | Data read operation wait count |

### V$STORAGE_TAG_CACHE_BASE {#vstorage_tag_cache_base}
---

Displays aggregate tag cache pool information.

| Column name | Description |
| -- | -- |
| POOL_ID | Cache pool identifier |
| TOTAL_CACHE_MEMORY | Total cache memory |
| TOTAL_OBJECT_COUNT | Total cached object count |
| TOTAL_LRU_LOOP_COUNT | Total LRU loop count |

### V$STORAGE_TAG_CACHE_OBJECTS {#vstorage_tag_cache_objects}
---

Displays details of individual cache blocks used by TAGDATA partition tables.

| Column name | Description |
| ---------- | -------------------------------------------------------------------------------------------------------------------- |
| POOL_ID | Identifier of the TAG cache pool that contains this object |
| CATEGORY | Category of the stored object |
| LATEST_HIT | Last access timestamp |
| STATUS | Cache status<br>None — memory allocated<br>Resides — retained in cache<br>Loading — reading table data from storage<br>ERROR! — error while loading data |
| WAIT_COUNT | Number of waits for a cache read while the block was in the Loading state |
| REF_COUNT | Number of sessions currently referencing the cache block |
| HIT_COUNT | Number of times a cache block was referenced |
| TABLE_ID | Table identifier |
| FILE_ID | File identifier |
| PART_ID | Partition identifier within the data file |
| SAVE_SCN | SCN of the table save operation |
| VSAVE_SCN | SCN of the table save operation |
| DELETE_SCN | SCN of the DELETE operation |
| OFFSET | Data file offset |
| DATA_SIZE | Data size before compression, or 0 |

### V$STORAGE_TAG_TABLE_FILES {#vstorage_tag_table_files}
---

Displays file information for TAGDATA partition tables.

| Column name | Description |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| TABLE_ID | Table identifier |
| FILE_ID | File identifier |
| STATE | Indexing state<br>COMPLETE — data stored and indexed<br>INDEXING — building the index<br>FILLED — full and awaiting indexing<br>PARTIAL — partially filled and awaiting indexing |
| REF_COUNT | Current reference count for the file |
| LOCK_COUNT | Lock count for this file. TRANSACTION row locks are separate. |
| ROW_COUNT | Number of records stored in the file, including those that were deleted |
| DEL_COUNT | Number of records deleted from the file |
| MIN_DATE | Earliest timestamp in the file |
| MAX_DATE | Latest timestamp in the file |

### V$STORAGE_TAG_INDEX {#vstorage_tag_index}
---

Displays indexes created on TAGDATA tables.

| Column name | Description |
| -------------------- | ----------------------------------------------------------------------------------------------------- |
| TABLE_ID | Table identifier |
| INDEX_ID | Index identifier. INDEX_ID 4294967295 denotes the default index created automatically with a TAG table. |
| INDEX_STATE | Indexing state<br>IDLE — indexing complete, waiting<br>INDEXING — indexing in progress<br>STORAGE FULL — indexing stopped because the disk is full |
| DISK_INDEX_END_RID | EndRID of the index most recently written to disk |
| MEMORY_INDEX_END_RID | EndRID of the index most recently applied in memory |
| TABLE_END_RID | EndRID of the data most recently applied to the table |

## TAG interval aggregation {#tag-rollup}
### V$ROLLUP {#vrollup}
---

See [Delayed aggregation](/dbms-v2/reference/system-catalog/vrollup/) if several sources have the same job name. An active level alone does not mean that all source rows have reached the aggregate.

| Column name | Description |
| -------------- | ------------------------------------------------------- |
| DATABASE_ID | Logical database identifier |
| DATABASE_NAME | Logical database name |
| TABLESPACE_ID | Physical tablespace identifier |
| ID | ROLLUP job ID |
| ROLLUP_NAME | ROLLUP name |
| ROLLUP_TABLE | ROLLUP table name |
| SOURCE_TABLE | Source read directly by the job, such as a TAG partition or lower-level aggregate |
| COLUMN_NAME | Value column being aggregated |
| ROOT_TABLE | Name of the original TAG table at the root of the hierarchy |
| USER_ID | Owner’s user ID |
| OWNER_NAME | Owner name |
| INTERVAL_TIME | Data aggregation interval in milliseconds |
| WAKEUP_INTERVAL| ROLLUP job execution interval in milliseconds |
| LAST_WAKEUP_TIME| Most recent wakeup time |
| NEXT_WAKEUP_TIME| Next scheduled wakeup time |
| ENABLED | Whether the ROLLUP is active (1/0) |
| END_RID | Last processed position for this source. It does not directly measure elapsed delay. |
| LAST_ELAPSED_MSEC | Elapsed time of the previous ROLLUP run in milliseconds |
| EXT_TYPE | 0 for basic, 1 for EXTENSION, 2 for Custom |
| PREDICATE | Filter for a conditional ROLLUP or SELECT text for a Custom ROLLUP |
| RUN_STATE | Thread state (I=INIT, S=SLEEPING, R=RUNNING) |

## License {#license}
### V$LICENSE_INFO {#vlicense_info}
---

This view shows license information. For Express in 9.0 Standard, see [usage and limits at the last successful check](/dbms-v2/operations/license/). If excess DBS usage blocks new SELECT statements, even SYS cannot query this view. See [Check the logs for error 3038](/dbms-v2/troubleshooting/express-3038/).

| Column name | Description |
| ---------------- | ---------------------- |
| ID | License ID |
| ISSUE_DATE | Issue date |
| TYPE | License type |
| CUSTOMER | Customer name |
| PROJECT | Project name |
| COUNTRY_CODE | Country code |
| INSTALL_DATE | Installation date |
| VIOLATE_STATUS | License violation status |
| VIOLATE_MSG | License violation message |

`V$LICENSE_STATUS` is not exposed by Standard 8.5.4 servers. Use `V$LICENSE_INFO` for license fields available in Standard Edition.

## Mutex waits {#mutex}
### V$MUTEX {#vmutex}
---

This view shows the server’s internal mutex state. It does not identify the user locking a particular inventory row. See [Lock waits and retries](/dbms-v2/tables/transaction/locking-conflict-timeout/) for write conflicts on rows or unique keys.

`WAIT_MSEC`, `WAIT_AVG_MSEC`, `HELD_MSEC`, and `HELD_AVG_MSEC` are `DOUBLE` values in milliseconds.

| Column | Description | Notes |
| -------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------- |
| OBJECT | Address of the mutex object | |
| NAME | The name given when creating the mutex | |
| TYPE | Mutex type | Mutex: pmuMutex<br>RW Mutex: pmuRWMutex |
| OWNER | ID of the thread that acquired the mutex | Mutex — 0 when no thread holds the mutex<br>RW Mutex w/ Read-Lock — 0<br>RW Mutex w/ Write-Lock — ID of the thread holding the write lock |
| LOCK_COUNT | Number of threads that acquired the mutex | For an RW Mutex, the count can be 2 or higher. |
| PEND_COUNT | Number of threads waiting to acquire a mutex | Collected only when TRACE_MUTEX_WAIT_STATUS=1 |
| TRY_COUNT | Mutex acquisition attempts | Collected only when TRACE_MUTEX_WAIT_STATUS=1 |
| READ_TRY_COUNT | Read lock acquisition attempts | RW Mutex only. Collected only when TRACE_MUTEX_WAIT_STATUS=1. |
| WRITE_TRY_COUNT | Write lock acquisition attempts | RW Mutex only. Collected only when TRACE_MUTEX_WAIT_STATUS=1. |
| CONFLICT_COUNT | Failed mutex acquisitions | Collected only when TRACE_MUTEX_WAIT_STATUS=1 |
| READ_CONFLICT_COUNT | Failed read lock acquisitions | RW Mutex only. Collected only when TRACE_MUTEX_WAIT_STATUS=1. |
| WRITE_CONFLICT_COUNT | Failed write lock acquisitions | RW Mutex only. Collected only when TRACE_MUTEX_WAIT_STATUS=1. |
| WAIT_MSEC | Total time waiting to acquire the mutex | Collected only when TRACE_MUTEX_WAIT_STATUS=1.<br>Not recorded for RW Mutex. |
| WAIT_AVG_MSEC | Average time from an attempt to successful mutex acquisition | Collected only when TRACE_MUTEX_WAIT_STATUS=1.<br>Not recorded for RW Mutex. |
| HELD_MSEC | Total time from mutex acquisition to release | Collected only when TRACE_MUTEX_WAIT_STATUS=1.<br>Not recorded for RW Mutex. |
| HELD_AVG_MSEC | Average time from mutex acquisition to release | Collected only when TRACE_MUTEX_WAIT_STATUS=1.<br>Not recorded for RW Mutex. |

### V$MUTEX_WAIT_STAT {#vmutex_wait_stat}
---

Displays the call stacks of threads currently waiting for mutexes.

| Field | Description | Notes |
| --------- | ------------------- | -------------------------------- |
| THREAD_ID | ID of the thread waiting to acquire the mutex | |
| OBJECT | Address of the mutex being acquired | Same as OBJECT in V$MUTEX |
| DEPTH | Call stack depth | Collected only when TRACE_MUTEX_WAIT_STACK=1 |
| SYMBOL | Symbol of the function that requested mutex acquisition | Collected only when TRACE_MUTEX_WAIT_STACK=1 |

## Cluster status and replication {#cluster}

The following virtual tables apply to [Cluster nodes](/dbms-v2/reference/configuration/configuration-2/). Standard servers do not show them. Check `V$TABLES` for availability in your running edition before querying.

### V$NODE_STATUS {#vnode_status}
---

Shows node status in Cluster. Each query returns one row.

| Column name | Description |
| -------- | ------------------------------------------------------------- |
| NODETYPE | Node type. Only two types can be queried.<br>Broker<br>Warehouse |
| STATE | Node status |
| HOST | Host name of this node |
| COORD_HOST | Coordinator host |
| COORD_HTTP_ADMIN_PORT | Coordinator HTTP administration port |

### V$DDL_INFO {#vddl_info}
---

Displays DDL operations executed in the cluster.

| Column name | Description |
| -------------- | ----------------------- |
| SEQUENCENUMBER | DDL sequence number |
| TIME | DDL execution time |
| VALUE | DDL query result value (Internal server use) |
| CLIENT | Client name |
| BROKER | Node name of the Leader Broker |
| USER | Username |
| SQL | DDL query value |

### V$REPLICATION {#vreplication}
---

Displays replication operation information.

| Column name | Description |
| ---------------- | ---------------------------------- |
| HOSTNAME | Host name of the node running replication |
| MODE | (Internal server use) |
| STATE | Node status |
| ADDR | Replication Manager address |
| PORT_NO | Replication Manager port number |
| MAX_SENDER_COUNT | Maximum number of Senders that can be created |
| RUN_SENDER_COUNT | Maximum number of active Senders |

### V$REPL_SENDER {#vrepl_sender}
---

Displays sender information during replication.

| Column name | Description |
| ------------------ | ---------------------------------- |
| HOSTNAME | Host name of the node running replication |
| ID | Sender identifier |
| STATUS | Sender thread status |
| PAYLOAD_SENT_COUNT | Number of payloads sent by the Sender |
| PAYLOAD_SENT_BYTES | Total size of payloads sent by the Sender |
| QUEUE_REMAIN_COUNT | Number of buffers remaining in the Send Queue |
| NET_SEND_COUNT | Total number of sends |
| NET_SEND_SIZE | Total size sent |
| NET_RECV_COUNT | Total number of receives |
| NET_RECV_SIZE | Total size received |

### V$REPL_SENDER_META {#vrepl_sender_meta}
---

Displays sender metadata during replication.

| Column name | Description |
| ---------- | ---------------------------------- |
| HOSTNAME | Host name of the node running replication |
| SENDER_ID | Sender identifier |
| TABLE_ID | Target table identifier |
| TABLE_TYPE | Target table type |
| BEGIN_RID | Target record start RID |
| END_RID | Target record end RID |

### V$REPL_RECEIVER {#vrepl_receiver}
---

Displays receiver information during replication.

| Column name | Description |
| ------------------ | ---------------------------------- |
| HOSTNAME | Host name of the node running replication |
| STATUS | Receiver thread status |
| PAYLOAD_RECV_COUNT | Number of payloads received from sender |
| PAYLOAD_RECV_BYTES | Total payload size received from Sender |
| QUEUE_REMAIN_COUNT | Number of buffers remaining in the Receive Queue |
| NET_SEND_COUNT | Total number of sends |
| NET_SEND_SIZE | Total size sent |
| NET_RECV_COUNT | Total number of receives |
| NET_RECV_SIZE | Total size received |

### V$REPL_RECEIVER_META {#vrepl_receiver_meta}
---

Displays receiver metadata during replication.

| Column name | Description |
| ---------- | ---------------------------------- |
| HOSTNAME | Host name of the node running replication |
| TABLE_ID | Target table identifier |
| TABLE_TYPE | Target table type |
| BEGIN_RID | Target record start RID |
| END_RID | Target record end RID |

### V$REPL_READER {#vrepl_reader}
---

Displays reader information during replication.

| Column name | Description |
| ----------- | ---------------------------------- |
| HOSTNAME | Host name of the node running replication |
| SENDER_ID | Sender identifier |
| ID | Reader identifier |
| STATUS | Reader thread status |
| FETCH_COUNT | FETCH count |

### V$REPL_READER_META {#vrepl_reader_meta}
---

Displays reader metadata during replication.

| Column name | Description |
| ---------- | ---------------------------------- |
| HOSTNAME | Host name of the node running replication |
| SENDER_ID | Sender identifier |
| ID | Reader identifier |
| TABLE_ID | Target table identifier |
| TABLE_TYPE | Target table type |
| BEGIN_RID | Target record start RID |
| END_RID | Target record end RID |

### V$REPL_WRITER {#vrepl_writer}
---

Displays writer information during replication.

| Column name | Description |
| ------------ | ---------------------------------- |
| HOSTNAME | Host name of the node running replication |
| ID | Writer identifier |
| STATUS | Writer thread status |
| APPEND_COUNT | APPEND count |

### V$REPL_WRITER_META {#vrepl_writer_meta}
---

Displays writer metadata during replication.

| Column name | Description |
| ---------- | ---------------------------------- |
| HOSTNAME | Host name of the node running replication |
| ID | Writer identifier |
| TABLE_ID | Target table identifier |
| TABLE_TYPE | Target table type |
| BEGIN_RID | Target record start RID |
| END_RID | Target record end RID |

## View lists, retention and authentication {#others}
### V$TABLES {#vtables}
---

Lists all virtual tables with names starting with V$.

| Column name | Description |
| ----------- | ------------ |
| NAME | Table |
| TYPE | Table Type |
| DATABASE_ID | Logical database identifier |
| TABLESPACE_ID | Physical tablespace identifier |
| DATABASE_NAME | Logical database name |
| ID | Table identifier |
| USER_ID | User who created the table |
| COLCOUNT | Number of columns |
| FLAG | Table attribute flags (internal) |

### V$COLUMNS {#vcolumns}
---

Displays virtual table column information.

| Column name | Description |
| -------------------- | ---------- |
| NAME | Column |
| TYPE | Column data type |
| DATABASE_ID | Logical database identifier |
| TABLESPACE_ID | Physical tablespace identifier |
| ID | Column identifier |
| LENGTH | Column size |
| PRECISION | Precision, the total number of digits for types such as DECIMAL |
| SCALE | Scale, the number of digits after the decimal point for types such as DECIMAL |
| NEXTVAL | Next value of the AUTO_INCREMENT column |
| EMBEDDING_SPACE | EMBEDDING_SPACE name declared on a VECTOR column. Available only in builds with VECTOR support. |
| TABLE_ID | Table identifier |
| FLAG | Internal data |
| PART_PAGE_COUNT | Unused |
| PAGE_VALUE_COUNT | Unused |
| MINMAX_CACHE_SIZE | Unused |
| MAX_CACHE_PART_COUNT | Unused |

### V$RETENTION_JOB {#vretention_job}
---

Shows job status for each TAG, KV or LOG table with an assigned retention policy. If a policy appears in [M$RETENTION](/dbms-v2/reference/system-catalog/meta/#mretention) but the target is missing from this list, verify the database, owner and assignment to the table.

| Column name | Type | Description |
|---|---|---|
| USER_NAME | VARCHAR | The user owning the table |
| TABLE_NAME | VARCHAR | Target table assigned to the policy |
| POLICY_NAME | VARCHAR | The name of the applied policy |
| STATE | VARCHAR | Job status (RUNNING/WAITING/STOPPED) |
| LAST_DELETED_TIME | DATETIME | Deletion cutoff for the last successful DELETE. It differs from the job start and completion times. |
| DATABASE_ID | ULONG | The database identifier |
| DATABASE_NAME | VARCHAR | Database name |
| START_TIME | DATETIME | Initial schedule reference. NULL for jobs created without START AT. |
| NEXT_RUN_TIME | DATETIME | Scheduled time of the current pending run. NULL for jobs created without START AT. |

START_TIME and NEXT_RUN_TIME follow the existing columns. Applications that depend on the output should select the required columns explicitly. Both fields describe the schedule. Actual start and finish times can differ. The two values match for a new job. While a job runs, waits or retries, NEXT_RUN_TIME can be in the past.

```sql
SELECT DATABASE_NAME, TABLE_NAME, POLICY_NAME, STATE,
       LAST_DELETED_TIME, START_TIME, NEXT_RUN_TIME
  FROM V$RETENTION_JOB
 ORDER BY DATABASE_NAME, TABLE_NAME;
```

When a START AT job succeeds, NEXT_RUN_TIME advances to the next future time in the original schedule. A run that is still retrying after an error leaves the schedule unchanged. In Cluster, check the scheduled time and state on the Broker that runs the job. See [Managing retention policies](/dbms-v2/operations/admin/policy-data-retention/#retention-schedule).

### V$USER_AUTH_KEYS {#vuser_auth_keys}
---

Shows the status of registered public keys. For diagnostics, first check whether the key is active and valid. Remove account details, key contents and additional information from shared materials.

| Column name | Description |
| -- | -- |
| KEY_ID | Key identifier |
| USER_ID | User identifier |
| USER_NAME | Username |
| KEY_ALGO | Key algorithm |
| KEY_PARAM | Key Parameters |
| PUBKEY | Public key text |
| ACTIVATED | Whether the key is active |
| VALID_AFTER | Start date of key validity |
| VALID_BEFORE | End date of key validity |
| COMMENT | Key comment |
| ADDITIONAL_INFO | Additional information stored with the key |
