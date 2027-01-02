---
type: dbms
title: "Standard settings and defaults"
weight: 10
toc: true
description: "Check effective values, memory and connection limits, settings you can change at runtime, and changes when migrating from 8.5 or 8.7 to 9.0."
nextstep: reference/system-catalog/virtual
aliases:
  - /dbms-9.0/reference/configuration/configuration/
---

{{< dbms-lookup "Find a configuration key" "Try PORT_NO, memory or CACHE" >}}

The settings to check depend on whether you are running out of connections, one query is using too much memory or disk writes have stopped. Enter a key such as `MAX_SESSION_COUNT` in the search field above or use the symptom table below.

{{< dbms_since >}}

| Symptom | Settings to compare |
|---|---|
| The connection closes while idle | [Session timeouts](#timeout-scope) and `SESSION_IDLE_TIMEOUT_SEC` |
| The last response is missing at disconnect | [TCP close timeout for pending sends](#tcp-linger-timeout) |
| Memory settings differ from OS usage figures | [Process, buffer and query limits](#memory-budget) and [current usage](/dbms/reference/system-catalog/virtual/#vsysmem) |
| TAG ingestion or processing of older rows behaves unexpectedly | [TAG ingestion](#tag-table-settings) and [out-of-order LOG arrival times](/dbms/tables/log/arrival-time-model/) |
| SQL history is still missing after a settings change | [SQL_LOGGING](#sql_logging) and [per-connection values](/dbms/reference/system-catalog/virtual/#vsession) |
| Server startup fails with a configuration from an older version | [Keys removed in 8.7](#removed-properties-870), [keys removed in 9.0](#removed-properties-900) |

The tables show **the server’s built-in defaults for 9.0 Standard**. Effective values may differ because of `machbase.conf`, license policy or runtime changes. Use the [example query](#property-query-examples) to compare `V$PROPERTY.VALUE` and `DEFLT`. Specify sizes in bytes unless indicated otherwise. 1 MiB equals 1,048,576 bytes. For any setting without runtime instructions here, check [how to change it](#dynamic-keys) before applying it.

## Basic server settings {#basic-server-settings}

| Property | Default | Scope | Description |
|----------|--------|------|------|
| `PORT_NO` | 5656 | 1024~65535 | Client TCP/IP connection port |
| `BIND_IP_ADDRESS` | 0.0.0.0 | - | Client listener bind IP. `0.0.0.0` means all interfaces |
| `GRANT_REMOTE_ACCESS` | 1 | 0~1 | Allows remote access. 0 allows local access only |
| `MAX_SESSION_COUNT` | 1024 | 64~2^64-1 | Maximum concurrent sessions. See [Changes in 9.0](#resource-default-history) and [Capacity allocated at startup](#dynamic-keys). |
| `MAX_STMT_COUNT_PER_SESSION` | 1024 | 512~2^32-1 | Maximum statements per session |
| `SESSION_IDLE_TIMEOUT_SEC` | 0 | 0~2^64-1 | Session idle timeout in seconds. 0 disables it |
| `SESSION_QUERY_TIMEOUT_SEC` | 0 | 0~2^64-1 | Query execution timeout in seconds. 0 disables it |
| `TCP_LINGER_TIMEOUT` | 0 | -1 to 60 | [Pending sends at TCP close](#tcp-linger-timeout), in seconds. Requires a restart |
| `UNIX_PATH` | machbase-unix | - | Unix domain socket filename |
| `DBS_PATH` | ?/dbs | - | Database file directory (`?` means `$MACHBASE_HOME`) |
| `PID_PATH` | ?/conf | - | PID file directory |

### TCP close timeout for pending sends {#tcp-linger-timeout}

{{< dbms_since "v9.0.0" >}}

This property controls how the server handles data still in the send buffer when it closes a TCP connection.
For example, the server may close a connection before the client reads the last query result.
Omit the setting or use `0` to keep the existing immediate close behavior.

{{< dbms-figure "tcp-linger" >}}

| Value (seconds) | Server behavior | What to expect |
|---|---|---|
| `-1` | Disables `SO_LINGER`. | The operating system may continue sending pending data in the background. |
| `0` (default) | Closes the connection immediately. | Unsent data may be lost or the client may report a connection reset. |
| `1` to `60` | May wait up to the specified time to send pending data. | A client that stops reading responses can delay session cleanup. |

To **wait up to two seconds**, set the following value in `$MACHBASE_HOME/conf/machbase.conf` and restart the server.
You cannot change it at runtime with `ALTER SYSTEM SET`.

```ini
TCP_LINGER_TIMEOUT = 2
```

Run this query after the restart to check the effective value. On 8.5 and 8.7, run it before adding the property.
If the query returns no rows, omit the property on that installation.

```sql
SELECT NAME, VALUE, TYPE, DEFLT, MIN, MAX
FROM V$PROPERTY
WHERE NAME = 'TCP_LINGER_TIMEOUT';
```

The example returns the following row. Remove the setting and restart the server to restore the default.

| NAME | VALUE | TYPE | DEFLT | MIN | MAX |
|---|---:|---|---:|---:|---:|
| TCP_LINGER_TIMEOUT | 2 | SINT32 | 0 | -1 | 60 |

This setting applies to Machbase client communication (CMI) over TCP. It has no effect on Unix domain sockets.
To reduce the risk of losing a login rejection or a one-time cancellation response, the server disables
`SO_LINGER` on that connection before closing it.

For delays during queries, see [TCP data transfer](/dbms/connect/concepts-common/#tcp-transfer). For missing final responses or connection resets,
see [troubleshooting TCP close](/dbms/troubleshooting/server-connection/#tcp-close).

### Directory links in DBS_PATH {#db-path-links}

`DBS_PATH` and its parent directories may use directory symlinks. Windows also supports directory junctions in this path.
Verify the resolved path and mount as the server account. Replacing internal storage directories or version files with links can block startup or removal. STAGE and READ have separate file access rules.

## CPU and thread settings {#cpu-and-thread-settings}

| Property | Default | Scope | Description |
|----------|--------|------|------|
| `CPU_COUNT` | 1 | 0~2^32-1 | CPUs to use. 0 uses all CPUs |
| `CPU_PARALLEL` | 1 | 1~2^32-1 | Parallel threads per CPU |
| `CPU_AFFINITY_BEGIN_ID` | 0 | 0~2^32-1 | Starting CPU affinity ID |
| `CPU_AFFINITY_COUNT` | 0 | 0~2^32-1 | CPUs used for affinity. 0 means all |
| `DISK_IO_THREAD_COUNT` | 3 | 1~2^32-1 | Disk I/O threads |
| `INDEX_BUILD_THREAD_COUNT` | 3 | 0~2^32-1 | Index build threads. 0 disables index creation |
| `INDEX_LEVEL_PARTITION_BUILD_THREAD_COUNT` | 3 | 1~1024 | LSM index merge threads |
| `INDEX_LEVEL_PARTITION_AGER_THREAD_COUNT` | 1 | 1~1024 | Threads that delete obsolete LSM index files |
| `QUERY_PARALLEL_FACTOR` | 0 | 0~100 | Number of threads for parallel queries. The default is 0 in Standard and 4 in Cluster. |

<a id="memory-budget"></a>

## Memory configuration {#memory-configuration}

A `PROCESS_MAX_SIZE` value of 17,592,186,044,416 bytes (16 TiB) does not mean the server has allocated 16 TiB. Physical memory or OS and container limits may take effect first. Adding the cache, query and reference table limits also tells you little about current usage.

```sql
SELECT name, value, deflt, min, max
FROM v$property
WHERE name IN ('MAX_SESSION_COUNT', 'PROCESS_MAX_SIZE', 'TAG_TABLE_META_MAX_SIZE',
               'DISK_COLUMNAR_PAGE_CACHE_MAX_SIZE', 'TX_TABLE_BUFFER_SIZE',
               'TX_TABLE_SESSION_POOL_MAX_MEMORY_SIZE',
               'DISK_USED_RATIO_CAP', 'TAG_APPEND_BATCH_ROWS')
ORDER BY name;
```

For example, you may see the following values for `DISK_COLUMNAR_PAGE_CACHE_MAX_SIZE`.

| Value to compare | Bytes | Meaning |
|---|---:|---|
| `DEFLT` | 33,554,432 | 32 MiB without an explicit setting |
| `VALUE` | 2,147,483,648 | A 2 GiB limit in this example, matching the sample configuration distributed with Standard |
| With the default Express license | 134,217,728 | The 128 MiB limit imposed by the default Express license |

Check actual usage in [System memory](/dbms/reference/system-catalog/virtual/#vsysmem), [Page cache](/dbms/reference/system-catalog/virtual-table-full/#vstorage_dc_pagecache) and [Shared LOOKUP and VOLATILE space](/dbms/reference/system-catalog/virtual-table-full/#vstorage_dc_volatile_table). See [Express](/dbms/operations/license/) to determine which limits the license fixes.

| Property | Default | Scope | Description |
|----------|--------|------|------|
| `PROCESS_MAX_SIZE` | 16 TiB | 32 MiB~2^64-1 | Server-managed process memory limit. The server does not reserve the entire amount at startup. |
| `DISK_COLUMNAR_TABLESPACE_MEMORY_MAX_SIZE` | 8GB | 256MB~2^64-1 | Log table ingestion buffer limit. Adjust within the total memory budget |
| `DISK_COLUMNAR_TABLESPACE_MEMORY_MIN_SIZE` | 100MB | 1MB~2^64-1 | Memory preallocated at server startup |
| `DISK_COLUMNAR_TABLESPACE_MEMORY_EXT_SIZE` | 2MB | 1MB~2^64-1 | Column partition memory block size |
| `DISK_COLUMNAR_TABLESPACE_DWFILE_INT_SIZE` | 2MB | 1MB~2^32-1 | Initial doublewrite file size for data consistency and recovery |
| `DISK_COLUMNAR_TABLESPACE_DWFILE_EXT_SIZE` | 1MB | 1MB~2^32-1 | Doublewrite file growth increment |
| `DISK_COLUMNAR_PAGE_CACHE_MAX_SIZE` | 32 MiB | 0~2^64-1 | Disk page cache limit. The Standard sample sets 2 GiB. |
| `VOLATILE_TABLESPACE_MEMORY_MAX_SIZE` | 2GB | 0~2^64-1 | Total memory limit for Volatile/Lookup tables |
| `MAX_QPX_MEM` | 1GB | 1MB~2^64-1 | Maximum query processor memory for GROUP BY, ORDER BY, and similar operations |
| `MEMORY_ROW_TEMP_TABLE_PAGESIZE` | 32768 | 8KB~2^32-1 | Volatile/Lookup temporary table page size in bytes |

### Built-in defaults that changed in 9.0 {#resource-default-history}

{{< dbms_version_status "changed" "v9.0.0" >}}

| Setting name | Built-in default in 8.5 and 8.7 | Built-in default in 9.0 | Migration checks |
|---|---:|---:|---|
| `MAX_SESSION_COUNT` | 4,096 | 1,024 | Total connections from collectors and dashboards that maintain multiple simultaneous connections |
| `PROCESS_MAX_SIZE` | 8 GiB | 16 TiB | The older Standard sample explicitly set 16 GiB. The minimum remains 32 MiB. |
| `TAG_TABLE_META_MAX_SIZE` | 500 MiB | 16 TiB | The minimum remains 1 MiB. The maximum increased from 2^32−1 to 2^64−1 bytes. |

This table compares defaults. Before upgrading, check the values in your existing configuration file and the [limits for your license](/dbms/operations/license/). In 8.5 and 8.7, the built-in page cache default was 32 MiB while the distributed sample set 2 GiB.

## Disk I/O settings {#disk-i-o-settings}

| Property | Default | Scope | Description |
|----------|--------|------|------|
| `DISK_USED_RATIO_CAP` | 0 | 0~99 | Storage utilization threshold (%). A value of 0 disables it. Check [Disk usage](/dbms/reference/system-catalog/virtual/#vstorage_usage). |
| `DISK_BUFFER_COUNT` | 16 | 1~2^32-1 | Disk I/O buffers |
| `DISK_TABLESPACE_DIRECT_IO_WRITE` | 1 | 0~1 | Enables direct I/O for writes. Set to 0 for unsupported filesystems such as ZFS |
| `DISK_TABLESPACE_DIRECT_IO_READ` | 0 | 0~1 | Enables direct I/O for reads |
| `DISK_TABLESPACE_DIRECT_IO_FSYNC` | 0 | 0~1 | Enables fsync with direct I/O |
| `DISK_TABLESPACE_SYNCHRONOUS` | 1 | 0~3 | Synchronization policy. 0=OFF, 1=NORMAL, 2=FULL, 3=EXTRA |
| `DISK_COLUMNAR_TABLE_COLUMN_PART_IO_INTERVAL_MIN_SEC` | 3 | 0~2^32-1 | Partition file disk write interval in seconds |
| `DISK_COLUMNAR_TABLE_COLUMN_PART_FLUSH_MODE` | 0 | 0~1 | Whether to flush column partitions only when full |
| `DISK_COLUMNAR_TABLE_CHECKPOINT_INTERVAL_SEC` | 120 | 1~2^32-1 | Table checkpoint interval in seconds |
| `DISK_COLUMNAR_INDEX_CHECKPOINT_INTERVAL_SEC` | 120 | 1~2^32-1 | Index checkpoint interval in seconds |
| `DISK_COLUMNAR_TABLE_TIME_INVERSION_MODE` | 1 | 0~1 | If the LOG arrival time moves backward, 1 (`TRUE`) adjusts it to the previous arrival time plus 1 ns. With 0 (`FALSE`), the server rejects the row. |
| `DISK_COLUMNAR_TABLESPACE_MEMORY_SLOWDOWN_HIGH_LIMIT_PCT` | 80 | 0~100 | Memory usage threshold (%). Ingestion slows above this threshold |
| `DISK_COLUMNAR_TABLESPACE_MEMORY_SLOWDOWN_MSEC` | 1 | 0~2^32-1 | Wait per record in ms above the threshold |

For LOG tables, `DISK_COLUMNAR_TABLE_TIME_INVERSION_MODE=1` does not mean an explicitly supplied past timestamp is stored unchanged. Values earlier than the preceding `_ARRIVAL_TIME` are adjusted. Equal timestamps do not satisfy this reversal condition, so this setting does not make every row's timestamp unique. During migration, also check ordering and target state in the [time model](/dbms/tables/log/arrival-time-model/).

## Index settings {#index-settings}

| Property | Default | Scope | Description |
|----------|--------|------|------|
| `DEFAULT_LSM_MAX_LEVEL` | 2 | 0~3 | Default maximum LSM index level |
| `INDEX_BUILD_MAX_ROW_COUNT_PER_THREAD` | 100000 | 1~2^32-1 | Unindexed record count that triggers an index build |
| `INDEX_FLUSH_MAX_REQUEST_COUNT_PER_INDEX` | 3 | 1~2^32-1 | Maximum flush requests per index |
| `INDEX_LEVEL_PARTITION_BUILD_MEMORY_HIGH_LIMIT_PCT` | 70 | 0~100 | Maximum memory usage percentage for LSM index builds |
| `DISK_COLUMNAR_INDEX_SHUTDOWN_BUILD_FINISH` | 0 | 0~1 | Whether to flush all indexes to disk at shutdown |
| `DISK_COLUMNAR_INDEX_FDCACHE_COUNT` | 0 | 0~2^32-1 | Open index partition file descriptors |
| `DISK_COLUMNAR_TABLE_COLUMN_FDCACHE_COUNT` | 0 | 0~2^32-1 | Open column file descriptors |
| `DISK_COLUMNAR_TABLE_COLUMN_MINMAX_CACHE_SIZE` | 100MB | 0~2^64-1 | `_ARRIVAL_TIME` column MINMAX cache size in bytes |

## TAG table settings {#tag-table-settings}

`TAG_CACHE_MAX_MEMORY_SIZE` sets the **size of one pool**. Two pools at 512 MiB each have a combined limit of 1 GiB. Check `TAG_TABLE_META_MAX_SIZE` separately for the metadata limit. Default Express sets the TAG metadata limit to the process limit. You can adjust the per-pool TAG cache size independently of the license.

| Property | Default | Scope | Description |
|----------|--------|------|------|
| `TAG_CACHE_ENABLE` | 31 | 0~31 | TAG cache scope (bitwise OR). 0=disabled, 1=map, 2=row, 4=data file, 8=varchar file, 16=delete vector |
| `TAG_CACHE_MAX_MEMORY_SIZE` | 512MB | 32KB~2^64-1 | Maximum memory per TAG cache pool in bytes |
| `TAG_CACHE_POOL_COUNT` | 1 | 1~128 | TAG cache pools. Total limit = `TAG_CACHE_MAX_MEMORY_SIZE × TAG_CACHE_POOL_COUNT` |
| `TAG_MEMORY_INDEX_TYPE` | 1 | 0~1 | Memory index type. 0=RBTree, 1=BTree |
| `TAG_MEMORY_INDEX_PANOUT` | 255 | 127~65536 | B-tree index fanout. Applies when `TAG_MEMORY_INDEX_TYPE=1` |
| `TAGDATA_AUTO_META_INSERT` | 2 | 0~2 | Action when TAG_NAME is missing. 0=fail, 1=insert name only, 2=insert with metadata |
| `TAG_TABLE_META_MAX_SIZE` | 16 TiB | 1 MiB~2^64-1 | TAG metadata memory limit. The process limit also applies. |
| `TAG_PARTITION_COUNT` | 4 | 1~1024 | Tag table key-value partitions |
| `TAG_DATA_PART_SIZE` | 16MB | 1MB~1GB | Tag data partition size in bytes |
| `ROLLUP_FETCH_COUNT_LIMIT` | 3000000 | 0~2^32-1 | Rows fetched per ROLLUP thread operation. 0 removes the limit. |

### TAG Append group size {#tag-append-batch}

{{< dbms_since "v8.5.14" >}} {{< dbms_since "v8.7.4" >}}

`TAG_APPEND_BATCH_ROWS` is available from 8.5.14 in the 8.5 series and 8.7.4 in the 8.7 series. In Standard, it controls grouping rows in one Append packet by TAG partition.

| Property | Default | Scope | Meaning |
|---|---:|---|---|
| `TAG_APPEND_BATCH_ROWS` | 64 | 1~128 | Maximum rows written together to one partition. A value of 1 processes rows individually. |

An incomplete final group does not wait for the next packet. Distinguish this setting from the collector’s send batch size and success count. It does not apply to ordinary `INSERT`, other tables or partial-column input with `SQLAppendOpenColumns`. Cluster accepts this key and changes to it but leaves the ingestion group size unchanged. See [Append ingestion and error checks](/dbms/ingestion/append/).

## Security settings {#security-settings}

| Property | Default | Scope | Description |
|----------|--------|------|------|
| `ENABLE_CASE_SENSITIVE_PASSWORD` | 0 | 0~1 | Case-sensitive passwords. 0 converts passwords to uppercase |

## Session and query settings {#session-and-query-settings}

`TABLE_SCAN_DIRECTION` is not exclusive to TAG tables. It can also affect queries that use scan direction on LOG and other tables, and does not guarantee final result ordering. Use ORDER BY to specify output order and EXPLAIN to check the actual access path.

| Property | Default | Scope | Description |
|----------|--------|------|------|
| `TABLE_SCAN_DIRECTION` | 0 | -1~1 | -1=reverse, 0=table type default, 1=forward |
| `DDL_LOCK_TIMEOUT` | 0 | 0~1000000 | {{< dbms_since "v8.7.0" >}} DDL lock wait in seconds in Standard. A value of 0 returns an error immediately. |
| `SHOW_HIDDEN_COLS` | 0 | 0~1 | Whether `SELECT *` includes `_ARRIVAL_TIME` |
| `DURATION_BEGIN` | 0 | 0~2^32-1 | Default start offset in seconds for SELECT without `DURATION` |
| `DURATION_GAP` | 0 | 0~2^31-1 | Default duration in seconds for SELECT without `DURATION` |
| `LOOKUP_APPEND_UPDATE_ON_DUPKEY` | 0 | 0~1 | Duplicate key handling for Lookup table Append. 0=fail, 1=UPDATE |
| `LIN_HASH_BIT_SIZE` | 7 | 1~31 | Initial bucket bits for internal linear hashing |

After a server restart, new sessions inherit `DDL_LOCK_TIMEOUT` from `machbase.conf`. To change the current session, use `ALTER SESSION SET DDL_LOCK_TIMEOUT = seconds` and check the result in `V$SESSION`. Cluster Edition does not provide this property.

### Distinguish three timeouts {#timeout-scope}

| When the connection closes or waits | Startup setting | Change for the current connection | Column in `V$SESSION` |
|---|---|---|---|
| Idle connection waiting for the next request | `SESSION_IDLE_TIMEOUT_SEC` | [SESSION_IDLE_TIMEOUT_SEC](/dbms/sql/syntax/system-session-alter-syntax/#set-session_idle_timeout_sec) | `IDLE_TIMEOUT` |
| Running query or DML lock wait | `SESSION_QUERY_TIMEOUT_SEC` | [QUERY_TIMEOUT](/dbms/sql/syntax/system-session-alter-syntax/#set-query_timeout) | `QUERY_TIMEOUT` |
| Waiting for a lock that conflicts with DDL | `DDL_LOCK_TIMEOUT` | [DDL_LOCK_TIMEOUT](/dbms/sql/syntax/system-session-alter-syntax/#set-ddl_lock_timeout) | `DDL_LOCK_TIMEOUT` |

All three values are in seconds. Zero disables the timeout for idle connections and queries. For a DDL lock wait, zero returns an error immediately without waiting. See [Compare server and connection values](/dbms/reference/system-catalog/virtual/#vsession).

### Connections and independent read cursors {#read-cursors}

At capacity a new read can raise `ERR-02031: Resource busy (TRANSACTION read sessions)`.

On Standard, one connection can hold multiple independent read cursors. Three on connection A and two on connection B use five cursors across two connections.

With `MAX_SESSION_COUNT` set to N at startup, the independent read cursor limit across all connections is `N + floor(N / 4)`.

| MAX_SESSION_COUNT | Independent read cursors |
|---:|---:|
| 65 | 81 |
| 1,024 | 1,280 |
| 4,096 | 5,120 |

If new reads fail, close unused result sets and cursors first. Runtime changes to the connection limit leave cursor capacity unchanged. To increase it, edit `machbase.conf`, restart and check [startup memory](/dbms/operations/admin/diagnosis-observability/#store-memory).

## TRANSACTION settings {#transaction-settings}

{{< dbms_since "v9.0.0" >}}

[Properties no longer supported in 9.0.0](#removed-properties-900)

Writes to the same row or unique key can wait for the other transaction to finish. Writes to disjoint rows and keys can proceed concurrently. `QUERY_TIMEOUT` (seconds) and cancellation apply to DML waiting for locks. Object DDL locks have a separate `DDL_LOCK_TIMEOUT` (seconds).

[Two-connection exercise](/dbms/tables/transaction/locking-conflict-timeout/)

### TRANSACTION shared buffer size {#tx-table-buffer-size}

All connections use the same buffer to read and write TRANSACTION tables.
On Standard and Express, `TX_TABLE_BUFFER_SIZE` controls how much memory the server reserves at startup.

| Property | Default | Minimum | Takes effect |
|---|---|---|---|
| `TX_TABLE_BUFFER_SIZE` | 134217728 bytes (128 MiB) | 1048576 bytes (1 MiB) | Database creation or server startup |

{{< dbms-figure "tx-buffer" >}}

#### Set the buffer to 32 MiB

This example reduces the buffer on an edge server with limited memory. A smaller buffer can increase disk reads and writes.
Compare [memory usage and disk I/O](/dbms/operations/tuning/cache-tuning-memory/) before and after the change.

Set the following value in `$MACHBASE_HOME/conf/machbase.conf` and restart the server.
Keep the existing database. You cannot change this property at runtime with `ALTER SYSTEM SET`.

```ini
TX_TABLE_BUFFER_SIZE = 32M
```

Use an integer byte count or a single suffix `K`, `M` or `G`. Lowercase letters also work. Each unit is 1,024 times the previous one.
`1024K` is 1 MiB, `32M` is 33554432 bytes and `1G` is 1024 MiB. The server rejects `32MB`.

#### Check the configured size and actual block count

```sql
SELECT NAME, VALUE, TYPE, DEFLT, MIN, MAX
FROM V$PROPERTY
WHERE NAME = 'TX_TABLE_BUFFER_SIZE';
```

After a restart with `32M`, the query returns the following row. `VALUE`, `DEFLT`, `MIN` and `MAX` are in bytes.

| NAME | VALUE | TYPE | DEFLT | MIN | MAX |
|---|---:|---|---:|---:|---:|
| TX_TABLE_BUFFER_SIZE | 33554432 | UINT64 | 134217728 | 1048576 | 18446744073709551615 |

`MAX` is the largest value that `UINT64` can represent. The storage engine's block count limit,
`PROCESS_MAX_SIZE` and available system memory constrain the size you can allocate.

`VALUE` shows the configured byte count. The server **rounds down to whole 8 KiB (8192-byte) blocks**.

| Setting | VALUE | Blocks | Actual buffer |
|---|---:|---:|---:|
| `1024K` | 1048576 | 128 | 1 MiB |
| `32M` | 33554432 | 4096 | 32 MiB |
| `33554433` | 33554433 | 4096 | 32 MiB |
| `128M` | 134217728 | 16384 | 128 MiB |
| `256M` | 268435456 | 32768 | 256 MiB |

For example, setting `33554433` leaves one byte unused. Look for the following entry in the latest startup log.
The default file is `$MACHBASE_HOME/trc/machbase.trc`. If you changed `TRACE_LOGFILE_PATH`, check that directory.

```text
TX_TABLE_BUFFER_SIZE=33554433 bytes, shared_buffers=4096 blocks
```

The server rejects `0`, `-1` and `1048575` because they fall below the minimum.
If the buffer is too large for database creation or startup, [restore a working configuration](/dbms/troubleshooting/server-connection/#tx-buffer-recovery).

#### Compare the shared buffer and the idle read session pool

| Feature | Shared buffer | Idle read session pool |
|---|---|---|
| Contents | Table data | Read sessions kept for reuse |
| Standard default | 128 MiB | 128 MiB |
| Default Express | 128 MiB, configurable | Fixed at 64 MiB |
| Setting `0` | Rejected | Disables the idle pool where configurable |

To reduce memory retained by idle sessions, adjust `TX_TABLE_SESSION_POOL_MAX_MEMORY_SIZE` below.

### Memory for idle read sessions {#memory-for-idle-read-sessions}

| Property | Default | Scope | Meaning |
|---|---|---|---|
| `TX_TABLE_SESSION_POOL_MAX_MEMORY_SIZE` | 128 MiB | 0 to 9,223,372,036,854,775,807 bytes | Pool limit for idle TRANSACTION read sessions. Set to 0 to disable the idle pool. |

In 9.0 Standard, the setting takes effect after a server restart. The pool can also retain at most 128 idle sessions. `MAX_SESSION_COUNT` controls concurrent client connections separately. The default Express pool limit is 64 MiB. EXPRESS-UP uses the value in the installed license.

## Logging and diagnostics {#logging-and-diagnostics}

| Property | Default | Scope | Description |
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

Set `SQL_LOGGING` in `machbase.conf` and restart the server to apply the new default. New sessions inherit the server value. Because this setting requires a restart, `ALTER SYSTEM SET SQL_LOGGING` returns `ERR-02290`. See [SET SQL_LOGGING](/dbms/sql/syntax/system-session-alter-syntax/#set-sql_logging) for session changes and bit definitions.

```ini
SQL_LOGGING = 11
```

SQL logs go to the shared `machbase.trc` file under `TRACE_LOGFILE_PATH`. `TRACE_LOG_LEVEL` controls diagnostic logs for internal server modules. SQL logging enabled by `SQL_LOGGING` can still write entries when the diagnostic level is `0`.

## Properties no longer supported from 8.7.0 {#removed-properties-870}

{{< dbms_version_status "unsupported" "v8.7.0" >}}

These properties apply to 8.5 installations. Remove them from `machbase.conf` before starting a newer server. For replacements, see [Features Removed in 8.7.0](/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870).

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

Remove the following seven keys from `machbase.conf` before starting a 9.0 server. Keep a separate copy of the configuration file for the old server.

| Property | Earlier default | Earlier use | Support status |
| --- | --- | --- | --- |
| `TRANSACTION_BUSY_TIMEOUT_MS` | 30,000 → 0 ms | Wait time for retryable write conflicts in 8.7. A value of -1 waits until release or cancellation. A value of 0 returns immediately. | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `TRANSACTION_SYNCHRONOUS` | 2 | 8.7 TRANSACTION durability. 1 = NORMAL, 2 = FULL. | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `TRANSACTION_JOURNAL_MODE` | 4 | 8.7 TRANSACTION journal mode (0–4). 0 = DELETE, 4 = WAL. | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `META_SYNCHRONOUS` | Standard 2 / Cluster 1 | Metadata synchronization level (0–3) | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `META_JOURNAL_MODE` | Standard 0 / Cluster 4 | Metadata journal mode (0–5) | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `SQLITE_TRACE_FAILURE` | 1 | SQLite failure tracing (0 or 1) | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `SQLITE_LONG_TERM_INTERVAL` | 1,000,000 | SQLite long-running operation interval | {{< dbms_version_status "unsupported" "v9.0.0" >}} |

The default for `TRANSACTION_BUSY_TIMEOUT_MS` was 30,000 ms in 8.7.0 through 8.7.2. It changed to 0 ms in 8.7.3.

In 9.0, `QUERY_TIMEOUT` limits the duration of a query, including DML lock waits. `DDL_LOCK_TIMEOUT` controls DDL waits in Standard Edition. Both use seconds. Do not copy the old millisecond value directly.

### COLLECTOR_TIMEOUT_SEC {#collector_timeout_sec}

{{< dbms_version_status "unsupported" "v9.0.0" >}} In 8.5 and 8.7, `COLLECTOR_TIMEOUT_SEC` set the Collector timeout (default 30 seconds). Version 9.0 still accepts the key for configuration compatibility and shows it in `V$PROPERTY`, but ignores the value.

[Support ending in 9.0.0](/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-900)

## Property query examples {#property-query-examples}

```sql
-- Query all current property values
SELECT name, value, type FROM v$property ORDER BY name;

-- Query details for a specific property
SELECT name, value, min, max
  FROM v$property
 WHERE name = 'MAX_SESSION_COUNT';
```

### Settings you can change at runtime {#dynamic-keys}

The table lists common settings you can change with [ALTER SYSTEM SET](/dbms/sql/syntax/system-session-alter-syntax/). Some names in `V$PROPERTY` do not support runtime changes. Runtime changes affect the running server. Set values for the next startup in the configuration file.

| Applies to | Examples of settings you can change | Restrictions to check |
|---|---|---|
| Connections and idle sessions | `MAX_SESSION_COUNT`, `SESSION_IDLE_TIMEOUT_SEC` | In Standard, to exceed the capacity allocated at startup, change the configuration file and restart the server. |
| Diagnostics and queries | `TRACE_LOG_LEVEL`, `DUMP_APPEND_ERROR`, `QUERY_PARALLEL_FACTOR`, `DEFAULT_DATE_FORMAT` | Distinguish diagnostic logging from SQL logging for a session. |
| TAG ingestion and aggregation | `TAG_APPEND_BATCH_ROWS`, `TAG_CACHE_MAX_MEMORY_SIZE`, `ROLLUP_FETCH_COUNT_LIMIT` | In Standard, the group size takes effect with the next Append packet. |
| Memory and indexes | `PROCESS_MAX_SIZE`, `DISK_COLUMNAR_PAGE_CACHE_MAX_SIZE`, `TAG_TABLE_META_MAX_SIZE`, `DEFAULT_LSM_MAX_LEVEL` | Express limits fixed by the license cannot change at runtime. |
| Other | `LOOKUP_APPEND_UPDATE_ON_DUPKEY`, `LIN_HASH_BIT_SIZE`, [PVO cache settings](/dbms/reference/configuration/pvo-cache/) | Changing the PVO shard count requires a restart. |

The example below **changes diagnostic logging for the entire server**. Check your privileges and the existing value before running it.

```sql
ALTER SYSTEM SET TRACE_LOG_LEVEL = 3;
```

The next example uses the query timeout’s **startup setting name** in `ALTER SYSTEM SET`. The server rejects it with `ERR-02290`. Leave this example out of normal change procedures.

```text
ALTER SYSTEM SET SESSION_QUERY_TIMEOUT_SEC = 30;
```

To change only the current connection, use [ALTER SESSION SET QUERY_TIMEOUT](/dbms/sql/syntax/system-session-alter-syntax/#set-query_timeout). To change the default for new connections, set `SESSION_QUERY_TIMEOUT_SEC` in `machbase.conf` and restart the server.

## VECTOR_IVF_MEMORY_LIMIT {#vector_ivf_memory_limit}

{{< dbms_since "v9.0.0" >}}

| Item | Value |
|---|---|
| Target | IVF indexes in Standard Edition |
| Unit | Bytes |
| Default | 1073741824 (1 GiB) |
| Minimum | 1048576 (1 MiB) |
| Maximum | 9223372036854775807 |
| Dynamic change | Not supported. Change the configuration file and restart the server |

```ini
VECTOR_IVF_MEMORY_LIMIT=1073741824
```

Server-wide memory budget for building, caching and searching IVF indexes. The default 1 GiB allocates 512 MiB to BUILD and 256 MiB each to CACHE and SEARCH. This limit excludes HNSW, general SQL memory, DB buffers and the OS file cache. It does not cap total process RSS.

SEARCH reserves 1/8 of its budget per operation and accepts up to 8 operations. Memory retained after an operation finishes can leave less room for new reservations. If queries wait for memory, also check how long cursors and transactions stay open. Review memory use by the OS and other server components before raising the limit.

Use [V$VECTOR_IVF_MEMORY](/dbms/reference/system-catalog/search-indexes/#ivf-memory) to check reserved, used and retained memory separately.

## Remote READ settings {#read-remote-properties}

{{< dbms_since "v9.0.0" >}}

Set these properties in the Standard Edition server’s `machbase.conf` file.

| Property | Default | Meaning |
|---|---|---|
| `READ_REMOTE_CA_FILE` | The platform default CA | Server PEM file for TLS certificate verification in READ and COPY. The default file on Windows is `MACHBASE_HOME/conf/read-remote-ca.pem`. |
| `READ_REMOTE_NETRC_FILE` | Not specified | Server-side .netrc file for FTP and FTPS |
| `READ_REMOTE_MAX_SPOOL_BYTES` | `1000000000000` | Per-statement limit on the combined simultaneous use of temporary files for remote READ input, array conversion and HTTPS PUT. Range from 1 to 9,223,372,036,854,775,807. |

Temporary usage also includes remote files, nested SQL inputs and other READ temporary storage in the same statement. Distinguish [full downloads to the server](/dbms/files/read/operations/#full-download) from [range requests](/dbms/files/read/remote-read/ranges/). See [Managing authentication files and temporary space](/dbms/files/read/operations/#remote-read-spool) to check the total space one SQL statement uses at a time.

## STAGE {#stage-storage}

{{< dbms_since "v9.0.0" >}} Standard Edition

| Property | Default | Meaning |
|---|---|---|
| `STAGE_HOME` | `$MACHBASE_HOME/stage` | Dedicated absolute path outside the DB path hierarchy |
| `STAGE_USER_QUOTA` | 10737418240 | 10 GiB per owner |
| `STAGE_TOTAL_QUOTA` | 107374182400 | 100 GiB per instance |

Keep DISK backup paths separate from STAGE_HOME and its ancestors and children. [Examples](/dbms/backup/disk/) · [S3 settings](/dbms/backup/s3/)

Restart to apply. Both limits take positive byte counts or K, M, G suffixes. [Path rules and usage](/dbms/stage/usage/#settings)
