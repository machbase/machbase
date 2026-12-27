---
type: dbms
title: ALTER SYSTEM and ALTER SESSION
weight: 210
toc: true
description: Distinguish session settings from server-wide changes. Check the session ID, current settings, and load errors on the same connection.
aliases:
  - /dbms/reference/sql/syntax/system-session-alter-syntax/
  - /dbms-9.0/reference/sql/syntax/system-session-alter-syntax/
---

{{< dbms_since >}}

Use `ALTER SYSTEM` to change settings for the entire server or control other sessions. `ALTER SESSION` applies only to the current connection. In a connection pool, restore the settings before you return the connection.

| Situation | Command to check |
|---|---|
| Stop one long-running statement | [CANCEL SESSION](#kill-session--cancel-session) |
| Lock contention during schema changes | [DDL_LOCK_TIMEOUT](#set-ddl_lock_timeout) |
| Distinguish query timeouts from idle connection timeouts | [QUERY_TIMEOUT](#set-query_timeout) · [SESSION_IDLE_TIMEOUT_SEC](#set-session_idle_timeout_sec) |
| Current connection's time zone and error details | [Check session settings](#settings90) |
| Inspect rejected input values from a file | [INSERT_ERROR_PREVIEW and CLEAR_INSERT_ERRORS](#insert-preview) |

For general `ALTER SYSTEM` operations, use `SYS` or an account with `ALTER` on the target database. See [GRANT](/dbms/sql/syntax/user-auth-syntax/#grant-revoke) for privilege examples. Canceling or terminating sessions has additional restrictions depending on the target.

## ALTER SYSTEM {#alter-system}

{{< sql_syntax name="system" >}}

### Command list {#command-list}

| Command | Description |
|--------|------|
| `KILL SESSION n` | Forcibly terminates a session |
| `CANCEL SESSION n` | Cancels the current query while retaining the session |
| `CHECKPOINT` | Immediately synchronizes memory buffers to disk |
| `FREEZE` | Pauses all DML for backup preparation |
| `UNFREEZE` | Resumes DML paused by FREEZE |
| `FLUSH AGER` | Immediately runs the Ager to clean expired data |
| `FLUSH SYS_STAT` | Refreshes optimizer system statistics |
| `FLUSH PVO_CACHE` | Clears the PVO Statement cache |
| `FLUSH PAGE_CACHE` | Forcibly releases the OS page cache |
| `FLUSH TAG_CACHE` | Clears the TAG metadata cache |
| `INSTALL LICENSE` | Installs the license file from the default path |
| `INSTALL LICENSE = 'path'` | Installs the license file from a specified path |
| `CHECK DISK_USAGE` | Recalculates LOG table disk usage |
| `SET property = value` | Changes system properties dynamically |

---

### KILL SESSION / CANCEL SESSION {#kill-session--cancel-session}

After cancellation or timeout in an explicit transaction, check [transaction and cursor state](/dbms/tables/transaction/transaction/#cancel-recovery) before returning the connection to a pool.

```text
alter_system_kill_session_stmt   ::= 'ALTER SYSTEM KILL SESSION'   session_id
alter_system_cancel_session_stmt ::= 'ALTER SYSTEM CANCEL SESSION' session_id
```

Identify the connection first. Match the statement's `SESS_ID` in `V$STMT` to `V$SESSION.ID`. The numbers 6 and 12 below are sample session IDs. Using them without checking the connected user and running statement could interrupt someone else's work.

```sql
-- Inspect current sessions
SELECT id, user_id, client_type FROM v$session;
```

To **stop only the current statement**, the same user or SYS can run `CANCEL SESSION`. Verify that the statement has ended and the connection is reusable.

```sql
ALTER SYSTEM CANCEL SESSION 6;
```

SYS should run `KILL SESSION` only to **terminate the connection**. Afterward check for uncommitted transactions and retries triggered by automatic reconnection.

```sql
ALTER SYSTEM KILL SESSION 12;
```

---

### CHECKPOINT {#checkpoint}

```text
alter_system_checkpoint_stmt ::= 'ALTER SYSTEM CHECKPOINT'
```

Immediately synchronizes memory-buffered data to disk.

```sql
ALTER SYSTEM CHECKPOINT;
```

---

### FREEZE / UNFREEZE {#freeze--unfreeze}

```text
alter_system_freeze_stmt   ::= 'ALTER SYSTEM FREEZE'
alter_system_unfreeze_stmt ::= 'ALTER SYSTEM UNFREEZE'
```

Pause DML when you need consistency for an operation such as a file system snapshot. Check the scope and expected write interruption first. Even if the check fails, run `UNFREEZE` and confirm that collectors have resumed writing. For an [online backup](/dbms/sql/syntax/backup-restore-mount-syntax/), use the appropriate backup statement.

```sql
ALTER SYSTEM FREEZE;
-- (Perform backup or inspection)
ALTER SYSTEM UNFREEZE;
```

---

### FLUSH {#flush}

```text
alter_system_flush_stmt ::=
    'ALTER SYSTEM FLUSH'
    ( 'AGER'
    | 'SYS_STAT'
    | 'PVO_CACHE'
    | 'PAGE_CACHE'
    | 'TAG_CACHE' )
```

```sql
-- Run Ager immediately (clean expired data)
ALTER SYSTEM FLUSH AGER;

-- Refresh optimizer statistics
ALTER SYSTEM FLUSH SYS_STAT;

-- Clear PVO Statement cache
ALTER SYSTEM FLUSH PVO_CACHE;

-- Force OS page-cache release
ALTER SYSTEM FLUSH PAGE_CACHE;

-- Clear TAG metadata cache
ALTER SYSTEM FLUSH TAG_CACHE;
```

---

### INSTALL LICENSE {#install-license}

```text
-- Default path ($MACHBASE_HOME/conf/license.dat)
alter_system_install_license_stmt ::= 'ALTER SYSTEM INSTALL LICENSE'

-- Specified path
alter_system_install_license_path_stmt ::= 'ALTER SYSTEM INSTALL LICENSE' '=' "'" path "'"
```

Run just one of the two commands, according to the file location on the database server. After installation, check [license type and usage](/dbms/operations/license/). If queries are already blocked, follow the [error 3038 procedure](/dbms/troubleshooting/express-3038/).

```sql
-- Install from the default path
ALTER SYSTEM INSTALL LICENSE;

-- Install from a specified path
ALTER SYSTEM INSTALL LICENSE = '/tmp/new_license.dat';
```

---

### CHECK DISK_USAGE {#check-disk_usage}

```text
alter_system_check_disk_stmt ::= 'ALTER SYSTEM CHECK DISK_USAGE'
```

Recalculates `DC_TABLE_FILE_SIZE` in `V$STORAGE` from the filesystem. Use when
usage figures are inaccurate after a process failure or power outage.

```sql
ALTER SYSTEM CHECK DISK_USAGE;
```

---

### SET (dynamic system properties) {#set-dynamic-system-properties}

```text
alter_system_set_stmt ::=
    'ALTER SYSTEM SET' property_name '=' value_expr

value_expr ::=
    value
  | property_name '|'  number   -- Bitwise OR (add flags)
  | property_name '&' '~' number -- Bitwise AND NOT (remove flags)
```

The following are examples of adjustable properties. Record the original value and change one setting at a time within its supported range.

| Property | Description |
|------|------|
| `QUERY_PARALLEL_FACTOR` | Query parallelism thread count |
| `DEFAULT_DATE_FORMAT` | Default date format, such as `'YYYY-MM-DD HH24:MI:SS'` |
| `TRACE_LOG_LEVEL` | Trace log level (bit flags) |
| `DISK_COLUMNAR_PAGE_CACHE_MAX_SIZE` | Maximum disk columnar page-cache size |
| `MAX_SESSION_COUNT` | Maximum sessions |
| `SESSION_IDLE_TIMEOUT_SEC` | Session idle timeout (seconds) |
| `PROCESS_MAX_SIZE` | Maximum process memory size |
| `TAG_CACHE_MAX_MEMORY_SIZE` | Maximum TAG cache memory |
| `PVO_CACHE_ENABLE` | Enable PVO cache (0/1) |
| `PVO_CACHE_MAX_MEMORY_SIZE` | Maximum PVO cache memory |

```sql
-- Set values directly
ALTER SYSTEM SET TRACE_LOG_LEVEL = 3;
ALTER SYSTEM SET DEFAULT_DATE_FORMAT = 'YYYY-MM-DD HH24:MI:SS';
-- Check current values before changing
SELECT NAME, VALUE, MIN, MAX
  FROM V$PROPERTY
 WHERE NAME = 'MAX_SESSION_COUNT';

-- Add bit flags (OR)
ALTER SYSTEM SET TRACE_LOG_LEVEL = TRACE_LOG_LEVEL | 0x00000004;

-- Remove bit flags (AND NOT)
ALTER SYSTEM SET TRACE_LOG_LEVEL = TRACE_LOG_LEVEL & ~0x00000001;

-- Set a hexadecimal value
ALTER SYSTEM SET TRACE_LOG_LEVEL = 0x00000003;
```

---

## ALTER SESSION {#alter-session}

{{< sql_syntax name="session" >}}

[INSERT_ERROR_PREVIEW / CLEAR_INSERT_ERRORS](#insert-preview)

Changes session-level parameters.

```text
alter_session_stmt ::=
    'ALTER SESSION SET' session_property_name '=' value
```

### Inspect session settings {#settings90}

{{< dbms_since "v9.0.0" >}}

| ALTER SESSION SET | Value |
|---|---|
| [STANDARD_CONFORMING_STRINGS](/dbms/sql/syntax/string-literals/) | ON, OFF (default) |
| [TIMEZONE](/dbms/reference/configuration/configuration-timezone/#zone90) | `'UTC'`, `'+0900'`, `'America/New_York'` |
| [DETAILED_ERRORS](/dbms/reference/error-codes/#sqlstate) | ON, OFF (default) |

```sql
SELECT ID, TIMEZONE, TIMEZONE_OFFSET, STANDARD_CONFORMING_STRINGS,
       DETAILED_ERRORS FROM V$SESSION;
```

`TIMEZONE_OFFSET` is read-only and expressed in seconds. Restore session settings before returning a pooled connection.

Detailed diagnostics for `ERR-02391` show `SQLSTATE=21000`. `POSITION` appears only when the
location in the original SQL is known. Updated SDKs also report SQLSTATE with details OFF.
[Resolve ties](/dbms/troubleshooting/tie-conflict/#compatibility)

### SET SQL_LOGGING {#set-sql_logging}

{{< dbms_since "v8.5.0" >}}

Set a decimal bitmask from `0` to `15` for the current session. The change takes effect
immediately. A new session inherits the [server setting](/dbms/reference/configuration/configuration/#sql_logging) (default `11`).

| Bit (decimal) | Records written |
|---|---|
| `1` | Errors during SQL preparation, including parsing, validation, and optimization |
| `2` | Successful DDL in direct execution mode |
| `4` | Successful statements classified as DML, including SELECT and INSERT |
| `8` | Successful DELETE statements |

Add the desired bits. `3` combines `1 + 2`, `11` combines `1 + 2 + 8`, and `15` enables all four
bits. `0` disables these SQL logs. Ordinary DELETE uses bit `8`. Some ROLLUP DELETE statements
match both the DML and DELETE categories.

```sql
ALTER SESSION SET SQL_LOGGING = 15;
SELECT ID, SQL_LOGGING FROM V$SESSION;
ALTER SESSION SET SQL_LOGGING = 0;
```

PREPARE errors require bit `1`. EXECUTE errors on the SQL execution path are logged when the
mask is greater than `0`, even when the corresponding success bit is clear. FETCH errors on
the fetch path require bit `2`. A DDL statement that fails during PREPARE follows the PREPARE
rule. Administrative commands follow their statement classification and execution path. The mask
controls statement-level trace logging. Append calls and per-row changes require separate auditing.

### SET DEFAULT_DATE_FORMAT {#set-default_date_format}

```sql
ALTER SESSION SET DEFAULT_DATE_FORMAT = 'YYYY-MM-DD HH24:MI:SS';
ALTER SESSION SET DEFAULT_DATE_FORMAT = 'YYYYMMDD';
```

### SET SHOW_HIDDEN_COLS {#set-show_hidden_cols}

Controls whether `SELECT *` includes hidden columns (`_arrival_time`).

```sql
ALTER SESSION SET SHOW_HIDDEN_COLS = 1;  -- Show hidden columns
ALTER SESSION SET SHOW_HIDDEN_COLS = 0;  -- Hide hidden columns (default)
```

### SET FEEDBACK_APPEND_ERROR {#set-feedback_append_error}

Controls whether Append API error messages are sent to the client.

```sql
ALTER SESSION SET FEEDBACK_APPEND_ERROR = 1;  -- Send error messages
ALTER SESSION SET FEEDBACK_APPEND_ERROR = 0;  -- Do not send error messages (default)
```

### SET MAX_QPX_MEM {#set-max_qpx_mem}

Maximum memory in bytes for GROUP BY, DISTINCT, and ORDER BY in one SQL statement.

```sql
ALTER SESSION SET MAX_QPX_MEM = 1073741824;  -- 1GB
```

### SET DDL_LOCK_TIMEOUT {#set-ddl_lock_timeout}

In Standard Edition, this setting specifies the DDL lock wait time in seconds. The range is `0` to `1000000`. At the default of `0`, conflicting DDL returns `ERR-02031: Resource busy (<object>)` immediately.

```sql
ALTER SESSION SET DDL_LOCK_TIMEOUT = 10;  -- Wait up to 10 seconds
```

Changing this setting does not alter a running DDL wait. The new value applies
to subsequent DDL. Check per-session values in `V$SESSION.DDL_LOCK_TIMEOUT`.

```sql
SELECT id, user_name, ddl_lock_timeout
  FROM v$session
 WHERE closed = 0
 ORDER BY id;
```

See [DDL Concurrency and Locks](/dbms/sql/syntax/ddl-syntax/#ddl-concurrency) for conflict
scope and error handling.

### SET SESSION_IDLE_TIMEOUT_SEC {#set-session_idle_timeout_sec}

Maximum idle-session connection lifetime in seconds.

```sql
ALTER SESSION SET SESSION_IDLE_TIMEOUT_SEC = 300;  -- 5 minutes
```

### SET QUERY_TIMEOUT {#set-query_timeout}

Maximum query execution wait in seconds. Queries are cancelled automatically
when it expires.

```sql
ALTER SESSION SET QUERY_TIMEOUT = 60;  -- 60 seconds
```

---

## Related views {#related-views}

| View | Description |
|----|------|
| `v$session` | Connected sessions and per-session parameters |
| `v$storage` | Disk usage, including `DC_TABLE_FILE_SIZE` |
| `v$license_info` | Installed license information |
| `v$property` | System properties and current values |

```sql
-- List sessions
SELECT id, user_id, client_type, login_time FROM v$session;

-- Check system properties
SELECT name, value FROM v$property WHERE name = 'TRACE_LOG_LEVEL';
```

---

## Related documentation {#related-documentation}

- [ALTER SYSTEM Operations Guide](/dbms/operations/admin/alter-system/) – Procedures and command behavior
- [GRANT/REVOKE](/dbms/sql/syntax/user-auth-syntax/#grant-revoke) – ALTER SYSTEM privileges

## TRANSACTION_BUSY_TIMEOUT_MS {#transaction_busy_timeout_ms}

{{< dbms_version_status "unsupported" "v9.0.0" >}} In 8.7, set the write conflict wait time for the current connection and check it in V$SESSION. Run the following SQL only on 8.7.

```sql
ALTER SESSION SET TRANSACTION_BUSY_TIMEOUT_MS = 0;
SELECT ID, TRANSACTION_BUSY_TIMEOUT_MS FROM V$SESSION;
```

In 9.0, `QUERY_TIMEOUT` limits the duration of a query, including DML lock waits. `DDL_LOCK_TIMEOUT` controls DDL waits in Standard Edition. Both use seconds. Do not copy the old millisecond value directly.

[Properties no longer supported in 9.0.0](/dbms/reference/configuration/configuration/#removed-properties-900)

## ALTER SYSTEM FLUSH RESULT_CACHE {#alter-system-flush-result_cache}

{{< dbms_version_status "unsupported" "v8.7.0" >}} In 8.5, `ALTER SYSTEM FLUSH RESULT_CACHE` cleared cached query results. Use `V$RS_CACHE_LIST` and `V$RS_CACHE_STAT` to inspect that cache. The supported PVO Cache reuses execution plans and does not store query results.

[Migration from 8.5](/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870)

## Preview and clear load errors {#insert-preview}

{{< dbms_since "v9.0.0" >}}

`VALIDATE` and `ON ERROR IGNORE` collect diagnostics even when `INSERT_ERROR_PREVIEW` remains at its default, `OFF`. This applies to both `INSERT ... SELECT` and `COPY ... FROM FILE`. The setting controls whether to save **part of the rejected value**. Leave it off if you only need the error number or reason.

| Information to check | View to query on the same connection |
|---|---|
| The operation and the counts of rejected and stored rows | `V$INSERT_RESULT` |
| Number of rows for each error | `V$INSERT_ERROR_SUMMARY` |
| Which error occurred in which input row and column | `V$INSERT_ERRORS` |

Use the empty `ZZ_MAP` and the three-row `ZZ_SOURCE` from the [column mapping exercise](/dbms/sql/syntax/validate/#mapping). Turn preview on **before** validation. It cannot reconstruct values that the previous check did not save.

```sql
ALTER SESSION SET INSERT_ERROR_PREVIEW=ON;

VALIDATE INSERT INTO ZZ_MAP BY NAME
SELECT NOTE AS LABEL, DEVICE_NO AS ID
FROM ZZ_SOURCE ORDER BY SEQ;

SELECT ERROR_NO, REASON, COLUMN_NAME, VALUE_KIND, VALUE_LENGTH,
       VALUE_PREVIEW, TRUNCATED
FROM V$INSERT_ERRORS ORDER BY ERROR_NO;

```

You should see a duplicate key in row 2 and an excessive length in row 3. Review the diagnostics you need. Run the next statement only when you are ready to clear them.

```sql
ALTER SESSION SET CLEAR_INSERT_ERRORS=ON;
SELECT COUNT(*) FROM V$INSERT_ERRORS;
```

CSV read errors show the beginning of the record. Target errors show the available portion of the value, up to 256 bytes. Binary values appear in hexadecimal. Truncated previews have `TRUNCATED=1`. Detailed messages and values may contain sensitive information.

`CLEAR_INSERT_ERRORS=ON` resets the three diagnostic views and the preview setting. The final query returns 0. Save any results you need and clear the diagnostics before returning the connection to the pool.

A normal load or a statement with only `ON ERROR STOP` can leave diagnostics from earlier work. Check both `EXECUTION_ID` and the target table. [Validate and reload CSV](/dbms/ingestion/validate-load/) · [Actions by error cause](/dbms/files/read/troubleshooting/#load-errors) · [Columns in the three diagnostic views](/dbms/reference/system-catalog/virtual-table-full/#insert-errors)
