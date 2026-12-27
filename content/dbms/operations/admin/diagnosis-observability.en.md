---
type: dbms
title: "Compare logs, sessions, and storage activity"
weight: 20
toc: true
description: "Use the start time of an incident to match server logs with user sessions, active SQL statements, and resource usage."
aliases:
  - /dbms/operations-configuration-recovery/diagnosis-observability/
  - /dbms-9.0/operations-configuration-recovery/diagnosis-observability/
---

{{< dbms_since >}}

| Question | First source | What this alone cannot tell you |
|---|---|---|
| Which user requests have been running for a long time? | [Sessions and active statements](#execution-session) | The full history of completed statements |
| Why do the logs and monitoring show different disk usage? | [File system, storage, and license measurements](#capacity-disk) | Whether it is safe to remove internal files manually |
| Who is affected by memory pressure? | [Server and OS status](#memory-capacity) | The cost of each query and the impact of concurrent requests |
| Can I recover from the backup? | [Test a restore separately](#validation-backup) | Data integrity, which a backup success message alone cannot establish |

Use `M$` metadata tables for object definitions and `V$` virtual tables for current status.

<a id="log-diagnosis-logs"></a>

## Diagnostics and logs {#diagnostics-and-logs}

1. Record when the problem started and ended, along with client information.
2. Check server responsiveness with `machadmin -e`.
3. Find relevant operations in `V$SESSION` and `V$STMT`.
4. Inspect virtual tables for the affected area, such as storage, memory, or ROLLUP.
5. Compare server, client, and loader logs from the same time.
6. Save current configuration properties and baselines before making changes.

<a id="configuration-trace-log"></a>
<a id="log-diagnosis-logs-configuration-trace-log"></a>

<a id="trace-log-configuration-ref"></a>

## Trace log configuration {#trace-log-configuration}

Adjust trace levels, file sizes, and retention only as needed for diagnosis. Check property names, allowed values, and restart requirements for the current release in the [Configuration Reference](/dbms/reference/configuration/configuration/). Logs may contain sensitive SQL and data, so set access permissions and retention periods.

<a id="log-server-logs"></a>
<a id="log-diagnosis-logs-log-server-logs"></a>

<a id="server-log"></a>

## Server logs {#server-logs}

The default trace directory is `$MACHBASE_HOME/trc`. Inspect the actual directory and settings instead of assuming fixed filenames.

```bash
ls -lh "$MACHBASE_HOME/trc"
tail -n 200 "$MACHBASE_HOME/trc/machbase.trc"
```

Review the first error, preceding warnings, server startup and shutdown, and checkpoint and storage events chronologically, rather than merely counting error strings. Do not manually bulk-delete log files.

<a id="log-logs-machsql"></a>
<a id="log-diagnosis-logs-log-logs-machsql"></a>

<a id="machsql-log"></a>

## machsql logs {#machsql-logs}

`machsql.history` may contain credentials or sensitive SQL. Restrict history file permissions for production accounts and review the contents before sharing diagnostics. Preserve reproduction SQL together with the target database, execution time, results, and errors.

<a id="log-logs-machloader"></a>
<a id="log-diagnosis-logs-log-logs-machloader"></a>

<a id="machloader-log"></a>

## machloader logs {#machloader-logs}

For bulk loading, check the process exit code, summary, logs, and rejected-row file together.

- Schema and input column count and order
- Delimiters, quote characters, and encoding
- NULL and DATETIME formats
- First failed row and recurring error codes
- Final successful and failed row counts

Do not blindly replay the entire rejected-row file. Fix the cause, validate a sample, then reprocess only the failed rows.

<a id="item"></a>

<a id="metadata-table"></a>

## Metadata tables {#metadata-tables}

Inspect the current database schema through `M$SYS_TABLES`, `M$SYS_COLUMNS`, `M$SYS_INDEXES`, and related tables. Include database, owner, and object IDs in joins instead of joining by name alone. Avoid application dependencies on reserved object names or internal table structures.

<a id="item-2"></a>

<a id="virtual-table"></a>

## Virtual tables {#virtual-tables}

First check the actual columns in the current release.

```sql
SELECT * FROM V$SESSION LIMIT 1;
SELECT * FROM V$STMT LIMIT 1;
SELECT * FROM V$PROPERTY LIMIT 1;
SELECT * FROM V$STORAGE_USAGE LIMIT 1;
SELECT * FROM V$SYSMEM LIMIT 1;
SELECT * FROM V$ROLLUP LIMIT 1;
SELECT * FROM V$LICENSE_INFO LIMIT 1;
```

See the [system catalog](/dbms/reference/system-catalog/virtual-table-full/) for the full list and column definitions.

<a id="monitoring-capacity"></a>

## Monitoring and capacity management {#monitoring-and-capacity-management}

Base alerts on normal baselines, growth rates, peak workloads, and recovery headroom rather than fixed thresholds. Review file system and database storage usage together, including separate space used by backups and exports.

<a id="status-check-state-server"></a>
<a id="monitoring-capacity-status-check-state-server"></a>

<a id="server-state-ref"></a>

## Server state {#server-state}

```bash
"$MACHBASE_HOME/bin/machadmin" -e
```

A running process alone does not prove server health. Also check a native connection, a lightweight SQL query, and recent server logs.

<a id="execution-session"></a>
<a id="monitoring-capacity-execution-session"></a>

<a id="sessions-and-running-sql-ref"></a>

## Sessions and running SQL {#sessions-and-running-sql}

```sql
SELECT id, user_name, user_ip, login_time, client_type
FROM V$SESSION
ORDER BY login_time DESC;

SELECT sess_id, id AS stmt_id, state, record_size, query
FROM V$STMT
ORDER BY sess_id, id;
```

Match `ID` in the first query to `SESS_ID` in the second. `stmt_id` in the second query identifies the statement. A session can have several statements, so compare the timestamp, execution state, application, and query as well. `RECORD_SIZE` is the size of a result record. It does not count rows read so far.

Determine whether the delay comes from transferring a large result or waiting for a lock. Then choose between [canceling the statement and closing the connection](/dbms/operations/admin/alter-system/#kill-cancel-session).

<a id="capacity-disk"></a>
<a id="monitoring-capacity-capacity-disk"></a>

<a id="disk-capacity-ref"></a>

## Disk capacity {#disk-capacity}

```bash
df -h "$MACHBASE_HOME"
du -sh "$MACHBASE_HOME/dbs"
```

The commands above assume the default data path is on the same file system as the installation home. With a separate `DBS_PATH`, use the actual data path in both commands.

| Method | Scope |
|---|---|
| `df -h` | Used and available space on the entire file system containing the specified path |
| `du -sh` | Disk space allocated to the specified directory tree |
| `V$STORAGE_USAGE` | Capacity and usage limits of the file system that holds database storage |
| `V$STORAGE` | File statistics by component, including tables and indexes, as reported by the database |
| `V$LICENSE_INFO` on Express | DBS usage or violation status at the last successful check |

A backup on the same device as production data but outside `DBS_PATH` may reduce only file system free space. Conversely, totals for tables and indexes may omit files such as `transaction.store`. When `ERR-03038` mentions `DBS storage`, follow the [Express storage rules](/dbms/troubleshooting/express-3038/). Start with the [server logs](#server-log), since SELECT may also be blocked for SYS. Do not edit or remove internal files.

<a id="memory-capacity"></a>
<a id="monitoring-capacity-memory-capacity"></a>

<a id="memory"></a>

## Memory {#memory-2}

Compare available OS memory and swap, `V$SYSMEM`, cache use, and query concurrency. If the problem coincides with several apps starting queries, first reduce concurrency to test the cause. Use [memory diagnostics](/dbms/troubleshooting/performance/#memory-out-of) to separate sorting, result retrieval, and total process memory.

### Diagnose TRANSACTION memory use {#store-memory}

On Linux Standard, check memory attributed to the transaction store with `SM_SX_DB` in `V$SYSMEM`.

```sql
SELECT NAME, USAGE, MAX_USAGE
FROM V$SYSMEM
WHERE NAME = 'SM_SX_DB';
```

`USAGE` is the current allocation and `MAX_USAGE` is its peak. The figures include heap, shared memory and shutdown reserves in addition to the shared buffer. Blocks kept for reuse can remain counted after a query ends.
The OS page cache is excluded. Under memory pressure, compare process usage to `PROCESS_MAX_SIZE`, then check the [shared buffer and idle session pool](/dbms/reference/configuration/configuration/#tx-table-buffer-size) separately.

<a id="validation-backup"></a>
<a id="monitoring-capacity-validation-backup"></a>

<a id="backup-validation-ref"></a>

## Backup validation {#backup-validation}

Record the backup path, size, and completion status. Compare samples from a mounted backup. Then [verify the restore](/dbms/operations/admin/backup-restore-mount/#recovery-validation-checklist) in a separate environment, checking critical tables, row counts, time ranges, and application queries.

<a id="failure"></a>
<a id="monitoring-capacity-failure"></a>

## Collect diagnostic information {#collect-diagnostic-information}

- Release and edition
- Incident time and time zone
- Reproduction commands, database, and user
- Server, client, and loader logs
- Relevant virtual table results
- OS CPU, I/O, memory, and disk metrics
- Recent schema, configuration, or deployment changes
- Actions already attempted and their results

Remove credentials, AUTH KEYs, personal information, and sensitive raw data from support materials.

## When cancellation cannot reach the server {#when-cancellation-cannot-reach-the-server}

{{< dbms_since "v9.0.0" >}}

Cancellation needs a separate TCP connection. Check MAX_SESSION_COUNT capacity and routing to the original Broker in Cluster. When the server detects disconnection, it cancels the running or lock-waiting statement.

[Cancellation](/dbms/connect/concepts-common/#cancel90)
