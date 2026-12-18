---
type: dbms-v2
title: "Diagnose problems with error codes and logs"
weight: 10
toc: true
description: "Compare records from the same time across sources to distinguish a server outage, a privilege error, and a slow query."
original: /dbms/troubleshooting/troubleshooting/
---

{{< dbms_since >}}

If the dashboard stopped at 10:00, first check the collector and other users at that time. If ingestion continued but everyone received `ERR-03038` mentioning `DBS storage`, check the [Express storage logs](/dbms-v2/troubleshooting/express-3038/). If login itself fails, begin with [connection diagnostics](/dbms-v2/troubleshooting/server-connection/).

{{< v2-path "Determine the scope of an incident" "Last success" "First failure" "Logs from the same time" "Correct and retest" >}}

## Diagnose SQL execution {#diagnose-sql-execution}

{{< dbms_since "v9.0.0" >}}

| Symptom | Check |
|---|---|
| 2850 | Separate SQL into [one statement per request](/dbms-v2/sql/syntax/#one-statement). Avoid assuming that only some statements ran. |
| 2851 | For a NULL whose type cannot be inferred, specify a bind type or use `CAST` to state the target type. |
| 2857–2859 | Check savepoints, open cursors and APPEND state. Resolve uncommitted changes before DDL. |
| 3044 | Check region spelling. Previous zone retained |
| Rows remain after ROLLBACK | Check for a commit before DDL |
| Date differs by one day | Check for Z, explicit offsets and the session time zone. |

[Locate the error](/dbms-v2/reference/error-codes/#sqlstate) · [Check commit results](/dbms-v2/tables/transaction/transaction/#ddl90) · [Choose a time zone](/dbms-v2/reference/configuration/configuration-timezone/)

### Date and paging errors {#date-and-paging-errors}

| Error | Action |
|---|---|
| 2135 | Compare a numeric column with a value to form a predicate |
| 2229 | Check precision 0–9. Add durations to dates before comparison |
| 300, 2040 | Check hour 24, TIME with offsets and DATETIME limits |
| 2852, 2853 | Check FETCH count, OFFSET range and argument order. Start at OFFSET 0 |
| 2854–2856 | Check minute ranges, repeated units, the nine-digit fractional seconds limit and denominators. |

## Five troubleshooting steps {#five-troubleshooting-steps}

1. Record the failure time, executed command, complete error message, and `ERR-` code.
2. Use `machadmin -e` and a connection test to distinguish server, network, and authentication failures.
3. Inspect server logs and session/statement state from the same time.
4. Address one cause at a time and repeat the test with the same input.
5. Record the cause, action, validation results, and prevention measures.

<a id="symptom"></a>

## Identify symptoms {#identify-symptoms}

| Symptom | First checks |
|---|---|
| No server response | `machadmin -e`, process and port, server logs |
| Connection refused | Server state, listening address, firewall, port |
| Authentication failure | User, authentication mode, expiration, AUTH KEY state |
| SQL failure | Full SQL, target database and object, exact error code |
| Slow query | Execution plan, time range, rows scanned, concurrent load |
| Loading stopped | Successful/failed row counts, bad/log files, last successful position |

Restarting the server or changing settings before diagnosis can destroy evidence of the original cause.

<a id="diagnosis-commands"></a>

## Diagnostic commands {#diagnostic-commands}

```bash
machadmin -e
tail -100 "$MACHBASE_HOME/trc/machbase.trc"
```

If the server is running and you can connect with SQL, run these statements one by one. If queries are blocked, check the server logs and request times before trying other accounts.

```sql
SELECT * FROM V$VERSION;
SELECT ID, USER_NAME, CLOSED FROM V$SESSION ORDER BY ID;
SELECT ID, SESS_ID, STATE, QUERY FROM V$STMT ORDER BY ID;
SELECT * FROM V$STORAGE_USAGE;
SELECT NAME, VALUE FROM V$PROPERTY ORDER BY NAME;
```

Use `V$SESSION.ID` and `V$STMT.SESS_ID` to identify which connection ran each statement. If a completed statement has disappeared from the view, compare the error captured by the client at the time with the server logs. Mask sensitive values before sharing production output, which can contain SQL text, usernames and paths.

<a id="log-logs"></a>

## Inspect logs {#inspect-logs}

The default server log is `$MACHBASE_HOME/trc/machbase.trc`. Verify the actual path and rotation settings against `V$PROPERTY` and the installation configuration.

```bash
tail -100 "$MACHBASE_HOME/trc/machbase.trc"
rg -n 'ERR-|ERROR|WARN' "$MACHBASE_HOME/trc/machbase.trc"
```

The second command requires ripgrep (`rg`). If the log has rotated, also check the older files covering the incident time. Compare server and client timestamps in the same time zone.

Before changing log levels or file counts, query the current `TRACE_LOG_LEVEL`, `TRACE_LOGFILE_SIZE`, `TRACE_LOGFILE_COUNT`, and `TRACE_LOGFILE_PATH`. Excessive diagnostic logging during an incident can affect disk usage and performance.

<a id="cause-lookup-error-codes"></a>

## Diagnose by error code {#diagnose-by-error-code}

Record the exact error code and check its current definition in the [Error Code Reference](/dbms-v2/reference/error-codes/). If it is absent, collect the full message, server build, reproduction SQL, and log timestamp.

## Verify recovery and hand over the incident {#verify-recovery-and-hand-over-the-incident}

Check that the failed operation succeeds for the same user and time range. For writes, reconcile rows already stored and reprocess only missing data. Record the recovery time, measurements that demonstrate normal operation and outstanding checks separately.

| Handover item | Example record |
|---|---|
| Scope | Only the daily aggregate for device 7 failed. Live ingestion continued. |
| Comparison results | Compare raw and aggregate counts for the same tag, time zone and query period. |
| Action and verification | One change made, recovery confirmation time and whether the symptom returned |

[Detailed diagnostic information to collect](/dbms-v2/operations/admin/diagnosis-observability/#failure)
