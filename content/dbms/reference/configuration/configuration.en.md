---
type: docs
title: '20.2.1 Configuration Property Dictionary'
weight: 10
toc: true
aliases:
  - /dbms-9.0/reference/configuration/configuration/
---

{{< dbms_since >}}

This dictionary lists the main Standard Edition properties configured in
`$MACHBASE_HOME/conf/machbase.conf`. A server restart is required unless otherwise stated.

## Basic Server Settings

| Property | Default | Range | Description |
|----------|--------|------|------|
| `PORT_NO` | 5656 | 1024~65535 | Client TCP/IP connection port |
| `BIND_IP_ADDRESS` | 0.0.0.0 | - | Client listener bind IP. `0.0.0.0` means all interfaces |
| `GRANT_REMOTE_ACCESS` | 1 | 0~1 | Allows remote access. 0 allows local access only |
| `MAX_SESSION_COUNT` | 4096 | 64~2^64-1 | Maximum concurrent sessions |
| `MAX_STMT_COUNT_PER_SESSION` | 1024 | 512~2^32-1 | Maximum statements per session |
| `SESSION_IDLE_TIMEOUT_SEC` | 0 | 0~2^64-1 | Session idle timeout in seconds. 0 disables it |
| `SESSION_QUERY_TIMEOUT_SEC` | 0 | 0~2^64-1 | Query execution timeout in seconds. 0 disables it |
| `UNIX_PATH` | machbase-unix | - | Unix domain socket filename |
| `DBS_PATH` | ?/dbs | - | Database file directory (`?` means `$MACHBASE_HOME`) |
| `PID_PATH` | ?/conf | - | PID file directory |

## CPU and Thread Settings

| Property | Default | Range | Description |
|----------|--------|------|------|
| `CPU_COUNT` | 1 | 0~2^32-1 | CPUs to use. 0 uses all CPUs |
| `CPU_PARALLEL` | 1 | 1~2^32-1 | Parallel threads per CPU |
| `CPU_AFFINITY_BEGIN_ID` | 0 | 0~2^32-1 | Starting CPU affinity ID |
| `CPU_AFFINITY_COUNT` | 0 | 0~2^32-1 | CPUs used for affinity. 0 means all |
| `DISK_IO_THREAD_COUNT` | 3 | 1~2^32-1 | Disk I/O threads |
| `INDEX_BUILD_THREAD_COUNT` | 3 | 0~2^32-1 | Index build threads. 0 disables index creation |
| `INDEX_LEVEL_PARTITION_BUILD_THREAD_COUNT` | 3 | 1~1024 | LSM index merge threads |
| `INDEX_LEVEL_PARTITION_AGER_THREAD_COUNT` | 1 | 1~1024 | Threads that delete obsolete LSM index files |
| `QUERY_PARALLEL_FACTOR` | 0 | 0~100 | Parallel query execution threads. Default: 0 for Standard, 4 for Cluster |

## Memory Settings

| Property | Default | Range | Description |
|----------|--------|------|------|
| `PROCESS_MAX_SIZE` | 8GB | 1GB~2^64-1 | Maximum server process memory in bytes. Distribution samples may specify `16GB` |
| `DISK_COLUMNAR_TABLESPACE_MEMORY_MAX_SIZE` | 8GB | 256MB~2^64-1 | Log table ingestion buffer limit. Adjust within the total memory budget |
| `DISK_COLUMNAR_TABLESPACE_MEMORY_MIN_SIZE` | 100MB | 1MB~2^64-1 | Memory preallocated at server startup |
| `DISK_COLUMNAR_TABLESPACE_MEMORY_EXT_SIZE` | 2MB | 1MB~2^64-1 | Column partition memory block size |
| `DISK_COLUMNAR_TABLESPACE_DWFILE_INT_SIZE` | 2MB | 1MB~2^32-1 | Initial doublewrite file size for data consistency and recovery |
| `DISK_COLUMNAR_TABLESPACE_DWFILE_EXT_SIZE` | 1MB | 1MB~2^32-1 | Doublewrite file growth increment |
| `DISK_COLUMNAR_PAGE_CACHE_MAX_SIZE` | 2GB | 0~2^64-1 | Maximum page cache size in bytes |
| `VOLATILE_TABLESPACE_MEMORY_MAX_SIZE` | 2GB | 0~2^64-1 | Total memory limit for Volatile/Lookup tables |
| `MAX_QPX_MEM` | 1GB | 1MB~2^64-1 | Maximum query processor memory for GROUP BY, ORDER BY, and similar operations |
| `MEMORY_ROW_TEMP_TABLE_PAGESIZE` | 32768 | 8KB~2^32-1 | Volatile/Lookup temporary table page size in bytes |

## Disk I/O Settings

| Property | Default | Range | Description |
|----------|--------|------|------|
| `DISK_BUFFER_COUNT` | 16 | 1~2^32-1 | Disk I/O buffers |
| `DISK_TABLESPACE_DIRECT_IO_WRITE` | 1 | 0~1 | Enables direct I/O for writes. Set to 0 for unsupported filesystems such as ZFS |
| `DISK_TABLESPACE_DIRECT_IO_READ` | 0 | 0~1 | Enables direct I/O for reads |
| `DISK_TABLESPACE_DIRECT_IO_FSYNC` | 0 | 0~1 | Enables fsync with direct I/O |
| `DISK_TABLESPACE_SYNCHRONOUS` | 1 | 0~3 | Synchronization policy. 0=OFF, 1=NORMAL, 2=FULL, 3=EXTRA |
| `DISK_COLUMNAR_TABLE_COLUMN_PART_IO_INTERVAL_MIN_SEC` | 3 | 0~2^32-1 | Partition file disk write interval in seconds |
| `DISK_COLUMNAR_TABLE_COLUMN_PART_FLUSH_MODE` | 0 | 0~1 | Whether to flush column partitions only when full |
| `DISK_COLUMNAR_TABLE_CHECKPOINT_INTERVAL_SEC` | 120 | 1~2^32-1 | Table checkpoint interval in seconds |
| `DISK_COLUMNAR_INDEX_CHECKPOINT_INTERVAL_SEC` | 120 | 1~2^32-1 | Index checkpoint interval in seconds |
| `DISK_COLUMNAR_TABLE_TIME_INVERSION_MODE` | 1 | 0~1 | For reversed LOG timestamps: 1=adjust to previous timestamp+1ns, 0=reject ingestion |
| `DISK_COLUMNAR_TABLESPACE_MEMORY_SLOWDOWN_HIGH_LIMIT_PCT` | 80 | 0~100 | Memory usage threshold (%). Ingestion slows above this threshold |
| `DISK_COLUMNAR_TABLESPACE_MEMORY_SLOWDOWN_MSEC` | 1 | 0~2^32-1 | Wait per record in ms above the threshold |

For LOG tables, `DISK_COLUMNAR_TABLE_TIME_INVERSION_MODE=1` does not mean an explicitly supplied
past timestamp is stored unchanged.
Values earlier than the preceding `_ARRIVAL_TIME` are adjusted. Equal timestamps do not satisfy
this reversal condition, so this setting does not make every row's timestamp unique.
During migration, also check ordering and target state in the
[time model](/dbms/log-table-usage/arrival-time-model/).

## Index Settings

| Property | Default | Range | Description |
|----------|--------|------|------|
| `DEFAULT_LSM_MAX_LEVEL` | 2 | 0~3 | Default maximum LSM index level |
| `INDEX_BUILD_MAX_ROW_COUNT_PER_THREAD` | 100000 | 1~2^32-1 | Unindexed record count that triggers an index build |
| `INDEX_FLUSH_MAX_REQUEST_COUNT_PER_INDEX` | 3 | 1~2^32-1 | Maximum flush requests per index |
| `INDEX_LEVEL_PARTITION_BUILD_MEMORY_HIGH_LIMIT_PCT` | 70 | 0~100 | Maximum memory usage percentage for LSM index builds |
| `DISK_COLUMNAR_INDEX_SHUTDOWN_BUILD_FINISH` | 0 | 0~1 | Whether to flush all indexes to disk at shutdown |
| `DISK_COLUMNAR_INDEX_FDCACHE_COUNT` | 0 | 0~2^32-1 | Open index partition file descriptors |
| `DISK_COLUMNAR_TABLE_COLUMN_FDCACHE_COUNT` | 0 | 0~2^32-1 | Open column file descriptors |
| `DISK_COLUMNAR_TABLE_COLUMN_MINMAX_CACHE_SIZE` | 100MB | 0~2^64-1 | `_ARRIVAL_TIME` column MINMAX cache size in bytes |

## TAG Table Settings

| Property | Default | Range | Description |
|----------|--------|------|------|
| `TAG_CACHE_ENABLE` | 31 | 0~31 | TAG cache scope (bitwise OR). 0=disabled, 1=map, 2=row, 4=data file, 8=varchar file, 16=delete vector |
| `TAG_CACHE_MAX_MEMORY_SIZE` | 512MB | 32KB~2^64-1 | Maximum memory per TAG cache pool in bytes |
| `TAG_CACHE_POOL_COUNT` | 1 | 1~128 | TAG cache pools. Total limit = `TAG_CACHE_MAX_MEMORY_SIZE × TAG_CACHE_POOL_COUNT` |
| `TAG_MEMORY_INDEX_TYPE` | 1 | 0~1 | Memory index type. 0=RBTree, 1=BTree |
| `TAG_MEMORY_INDEX_PANOUT` | 255 | 127~65536 | B-tree index fanout. Applies when `TAG_MEMORY_INDEX_TYPE=1` |
| `TAGDATA_AUTO_META_INSERT` | 2 | 0~2 | Action when TAG_NAME is missing. 0=fail, 1=insert name only, 2=insert with metadata |
| `TAG_TABLE_META_MAX_SIZE` | 524288000 | 1MB~2^32-1 | Maximum TAGDATA table metadata memory in bytes |
| `TAG_PARTITION_COUNT` | 4 | 1~1024 | Tag table key-value partitions |
| `TAG_DATA_PART_SIZE` | 16MB | 1MB~1GB | Tag data partition size in bytes |
| `ROLLUP_FETCH_COUNT_LIMIT` | 3000000 | 0~2^32-1 | Rows fetched per rollup thread iteration. 0=unlimited |

## Security Settings

| Property | Default | Range | Description |
|----------|--------|------|------|
| `ENABLE_CASE_SENSITIVE_PASSWORD` | 0 | 0~1 | Case-sensitive passwords. 0 converts passwords to uppercase |

## Session and Query Settings

`TABLE_SCAN_DIRECTION` is not exclusive to TAG tables. It can also affect queries that use scan
direction on LOG and other tables, and does not guarantee final result ordering.
Use ORDER BY to specify output order and EXPLAIN to check the actual access path.

| Property | Default | Range | Description |
|----------|--------|------|------|
| `TABLE_SCAN_DIRECTION` | 0 | -1~1 | -1=reverse, 0=table type default, 1=forward |
| `DDL_LOCK_TIMEOUT` | 0 | 0~1000000 | Standard Edition DDL lock wait in seconds. 0 returns an error immediately |
| `SHOW_HIDDEN_COLS` | 0 | 0~1 | Whether `SELECT *` includes `_ARRIVAL_TIME` |
| `DURATION_BEGIN` | 0 | 0~2^32-1 | Default start offset in seconds for SELECT without `DURATION` |
| `DURATION_GAP` | 0 | 0~2^31-1 | Default duration in seconds for SELECT without `DURATION` |
| `LOOKUP_APPEND_UPDATE_ON_DUPKEY` | 0 | 0~1 | Duplicate key handling for Lookup table Append. 0=fail, 1=UPDATE |
| `LIN_HASH_BIT_SIZE` | 7 | 1~31 | Initial bucket bits for internal linear hashing |

After a server restart, `DDL_LOCK_TIMEOUT` in `machbase.conf` is copied to new sessions. Change the
current session value with `ALTER SESSION SET DDL_LOCK_TIMEOUT = seconds` and check it in `V$SESSION`.
Cluster Edition does not provide this property.

## TRANSACTION Settings

{{< dbms_since "v9.0.0" >}}

[Properties no longer supported in 9.0.0](#removed-properties-900)

Writes to the same row or unique key can wait for the other transaction to finish. Writes to disjoint rows and keys can proceed concurrently. `QUERY_TIMEOUT` (seconds) and cancellation apply to DML waiting for locks. Object DDL locks have a separate `DDL_LOCK_TIMEOUT` (seconds).

[Two-connection exercise](/dbms/rdb-table-usage/locking-conflict-timeout/)

## Logging and Diagnostics

| Property | Default | Range | Description |
|----------|--------|------|------|
| [`SQL_LOGGING`](#sql_logging) | 11 | 0~15 | Server default bitmask for SQL trace logging. New sessions inherit this value. |
| `TRACE_LOG_LEVEL` | 277 | 0~2^32-1 | Bitmask that selects internal module diagnostics |
| `TRACE_LOGFILE_PATH` | ?/trc | - | Trace log directory |
| `TRACE_LOGFILE_SIZE` | 10MB | 1MB~2^32-1 | Maximum trace log file size in bytes |
| `TRACE_LOGFILE_COUNT` | 1000 | 1~2^32-1 | Maximum trace log files |
| `DUMP_TRACE_INFO` | 300 | 0~2^32-1 | Interval in seconds for writing DBMS status to trc. 0 disables it |
| `DUMP_APPEND_ERROR` | 0 | 0~1 | Logs Append API errors to trc. Recommended for testing only |
| `FEEDBACK_APPEND_ERROR` | 1 | 0~1 | Sends Append error data to the client |
| `GEN_CORE_FILE` | 1 | 0~1 | Generates a core file on abnormal termination |
| `GEN_CALLSTACK_FOR_ABORT_ERROR` | 0 | 0~1 | Records a call stack on abnormal termination |

### SQL_LOGGING {#sql_logging}

{{< dbms_since "v8.5.0" >}}

Set `SQL_LOGGING` in `machbase.conf` and restart the server to apply a new default.
New sessions inherit the server value. `ALTER SYSTEM SET SQL_LOGGING` returns `ERR-02290`
because this property requires a restart. Use [SET SQL_LOGGING](../../sql/syntax/system-session-alter-syntax/#set-sql_logging)
to change the current session and see the bit definitions.

```ini
SQL_LOGGING = 11
```

SQL logging writes to the shared `machbase.trc` under `TRACE_LOGFILE_PATH`.
`TRACE_LOG_LEVEL` selects internal module diagnostics. SQL logging controlled by
`SQL_LOGGING` can still write entries when `TRACE_LOG_LEVEL` is `0`.

## Properties Removed from 8.7.0 {#removed-properties-870}

{{< dbms_version_status "unsupported" "v8.7.0" >}}

These properties apply to 8.5 installations. Remove them from `machbase.conf` before
starting a newer server. For replacements, see [Features Removed in 8.7.0](../../support-scope-constraints/compatibility-version/#removed-features-870).

Defaults below are built into the 8.5 server. A shipped configuration can override them. Keep Cluster administration settings such as `HTTP_ADMIN_PORT`.

| Property | Earlier default | Earlier use | Support status |
| --- | --- | --- | --- |
| `HTTP_AUTH` | 0 | DB HTTP authentication | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `HTTP_ENABLE` | 1 | Enable the DB HTTP service | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `HTTP_MAX_MEM` | 512 MiB | HTTP memory limit | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `HTTP_PORT_NO` | 5657 | DB HTTP listener port | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `RS_CACHE_APPROXIMATE_RESULT_ENABLE` | 0 | Allow approximate cached results | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `RS_CACHE_ENABLE` | 1 | Enable the result cache | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `RS_CACHE_MAX_MEMORY_PER_QUERY` | 16 MiB | Memory per cached query | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `RS_CACHE_MAX_MEMORY_SIZE` | 512 MiB | Total cache memory limit | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `RS_CACHE_MAX_RECORD_PER_QUERY` | 10,000 | Row limit per query | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `RS_CACHE_TIME_BOUND_MSEC` | 1,000 ms | Query time threshold for caching | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `STREAM_THREAD_COUNT` | 4 | STREAM worker threads | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `STREAM_WAIT_MS` | 10 ms | STREAM wait interval | {{< dbms_version_status "unsupported" "v8.7.0" >}} |

## Properties no longer supported in 9.0.0 {#removed-properties-900}

Remove these seven keys from `machbase.conf` before starting 9.0. Keep a copy of the old file for the previous server.

| Property | Earlier default | Earlier use | Support status |
| --- | --- | --- | --- |
| `TRANSACTION_BUSY_TIMEOUT_MS` | 30,000 → 0 ms | Retryable write conflicts in 8.7. −1 waits until release or cancellation, 0 returns immediately. | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `TRANSACTION_SYNCHRONOUS` | 2 | 8.7 TRANSACTION durability. 1 = NORMAL, 2 = FULL. | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `TRANSACTION_JOURNAL_MODE` | 4 | 8.7 TRANSACTION journal mode (0–4). 0 = DELETE, 4 = WAL. | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `META_SYNCHRONOUS` | Standard 2 / Cluster 1 | Metadata synchronization level (0–3) | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `META_JOURNAL_MODE` | Standard 0 / Cluster 4 | Metadata journal mode (0–5) | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `SQLITE_TRACE_FAILURE` | 1 | SQLite failure tracing (0 or 1) | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `SQLITE_LONG_TERM_INTERVAL` | 1,000,000 | SQLite long-running operation interval | {{< dbms_version_status "unsupported" "v9.0.0" >}} |

The default for `TRANSACTION_BUSY_TIMEOUT_MS` was 30,000 ms in 8.7.0–8.7.2 and 0 ms in 8.7.3 and later 8.7 releases.

In 9.0, `QUERY_TIMEOUT` limits the duration of a query, including DML lock waits. `DDL_LOCK_TIMEOUT` controls DDL waits in Standard Edition. Both use seconds. Do not copy the old millisecond value directly.

### COLLECTOR_TIMEOUT_SEC

{{< dbms_version_status "unsupported" "v9.0.0" >}} 9.0 accepts `COLLECTOR_TIMEOUT_SEC` in `machbase.conf` for compatibility and still lists it in `V$PROPERTY`. Its value has no effect. In 8.5 and 8.7 it set the Collector timeout in seconds (default 30).

[Support ending in 9.0.0](../../support-scope-constraints/compatibility-version/#removed-features-900)

## Property Query Examples

```sql
-- Query all current property values
SELECT name, value, type FROM v$property ORDER BY name;

-- Query details for a specific property
SELECT name, value, min, max
  FROM v$property
 WHERE name = 'MAX_SESSION_COUNT';
```

Dynamically configurable properties can be changed with `ALTER SYSTEM SET` without a server restart.

```sql
ALTER SYSTEM SET TRACE_LOG_LEVEL = 3;
ALTER SYSTEM SET SESSION_QUERY_TIMEOUT_SEC = 30;
```

## VECTOR_IVF_MEMORY_LIMIT

{{< dbms_since "v9.0.0" >}}

| Item | Value |
|---|---|
| Applies to | IVF indexes in the Standard Edition |
| Unit | Bytes |
| Default | 1073741824 (1 GiB) |
| Minimum | 1048576 (1 MiB) |
| Maximum | 9223372036854775807 |
| Dynamic change | Not supported. Change the configuration file and restart the server |

```ini
VECTOR_IVF_MEMORY_LIMIT=1073741824
```

This is the server-wide memory budget used for IVF building, caching, and searching.
Out of the default 1 GiB, BUILD gets 512 MiB while CACHE and SEARCH get 256 MiB each.
It is not a ceiling on HNSW, general SQL memory, DB buffers, the OS file cache, or total process
RSS.

SEARCH reserves one eighth of the search budget per task and accepts up to 8 tasks.
If memory remains held after a task ends, the headroom for new reservations can shrink.
When a task waits for budget, check the lifetime of open cursors and transactions as well.
Before raising the number, check the OS and other servers' memory usage together.

In [V$VECTOR_IVF_MEMORY](/dbms/reference/system-catalog/search-indexes/#ivf-memory),
read the reserved, actually used, and leftover amounts separately.

## Remote READ Settings {#read-remote-properties}

{{< dbms_since "v9.0.0" >}}

The following items are set in the server's `machbase.conf` in Standard Edition.

| Property | Default | Meaning |
|---|---|---|
| `READ_REMOTE_CA_FILE` | The platform default CA | Server PEM bundle for READ and COPY TLS verification. The Windows default file is `MACHBASE_HOME/conf/read-remote-ca.pem` |
| `READ_REMOTE_NETRC_FILE` | Not specified | The server-side .netrc file used for FTP and FTPS |
| `READ_REMOTE_MAX_SPOOL_BYTES` | `1000000000000` | Combined limit per statement for remote READ inputs, array conversion and HTTPS PUT spool files. The range is 1 to 9,223,372,036,854,775,807 |

The spool also includes the other READ spools a statement uses, such as those for remote files and
nested SQL input. See [operating the authentication files and the spool space](/dbms/dfq/operations/#remote-read-spool).
