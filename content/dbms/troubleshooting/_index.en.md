---
type: dbms
title: "Troubleshooting"
weight: 150
toc: true
description: "If you cannot connect or the data looks wrong, start at the first failed step and verify recovery under the same conditions."
aliases:
  - /dbms-9.0/troubleshooting/
---

**Troubleshooting** starts by finding the first point where the actual result diverges from what
you expected. If a dashboard still shows a temperature from ten minutes ago, the sensor may have
stopped sending, new readings may have reached another table, or the query may have excluded
them.

Record the time, server, database, command and first error message. Compare the collector’s last
send time with the newest row, then run the dashboard query under the same account to narrow the
search.

{{< dbms_since >}}

[Find an error number](/dbms/reference/error-codes/) · [Frequently asked questions](/dbms/troubleshooting/faq/) · [Diagnostic commands](/dbms/troubleshooting/troubleshooting/#diagnosis-commands)

<a id="which-task-is-blocked-ref"></a>

## Which task is blocked? {#which-task-is-blocked}

{{< dbms-cards >}}
troubleshooting/server-connection|Startup, connection or authentication failure|Compare local and remote connections, then check the account and authentication method.
troubleshooting/express-3038|Error 3038 blocks SELECT|Use Express logs when even SYS cannot query.
troubleshooting/item|Rows are missing after ingestion|Find and retry rejected source rows in APPEND, machloader or COPY.
stage/operations|Cannot open or save a staged file|Check the location, caller privileges, name conflicts and restore state
troubleshooting/performance|Slow queries, empty results or low memory|Check the time range, execution plan, transaction contention and resources.
troubleshooting/rollup|ROLLUP results differ from the source|Distinguish delays processing new input from corrections to historical data.
troubleshooting/tie-conflict|Time-series SQL tie error 2391|Decide which of two candidates at the same time to select.
troubleshooting/recovery-backup|Backup, restore or mount failure|Identify the failed step, preserve the source and verify again.
troubleshooting/cluster|Unhealthy Cluster node|Find the first affected node and determine when service can resume.
{{< /dbms-cards >}}

## When only certain SQL statements fail {#when-only-certain-sql-statements-fail}

| Symptom | Where to check first |
|---|---|
| SQL request, binding, date or pagination error | [Diagnosis by error number](/dbms/troubleshooting/troubleshooting/#diagnose-sql-execution) |
| Rows remain after `ROLLBACK`. | [Commit immediately before DDL](/dbms/tables/transaction/transaction/#ddl90) |
| UPDATE or DELETE fails on TAG or LOOKUP. | [TAG update conditions](/dbms/tables/tag/constraints-errors-troubleshooting/) · [LOOKUP conditions](/dbms/tables/lookup/constraints-errors-troubleshooting/) |
| Recursive traversal fails with `ERR-02392`. | [Input restrictions for the anchor and recursive terms](/dbms/reference/error-codes/#recursive-input) |

<a id="dfe--copy"></a>

### File transfer error {#file-transfer-error}

{{< dbms_since "v9.0.0" >}}

[PUT · GET · COMPLETION_UNKNOWN](/dbms/stage/transfer-errors/#unknown)

If a [file export](/dbms/sql/syntax/copy-syntax/#copy-to) returns `COMPLETION_UNKNOWN`, verify that the remote object exists and check its contents first. Resending the request before verification could conflict with the existing upload. See [Remote export errors and recovery](/dbms/files/export/troubleshooting/).

## When the cause is unclear {#when-the-cause-is-unclear}

{{< dbms-path "Diagnostic steps" "Record symptoms and times" "Find the first failed step" "Address one cause" "Retest under the same conditions" >}}

Before restarting a production server, record **when the first failure occurred, its time zone, the last success time and the full error code**. Check whether several devices stopped together or whether the problem affects only one collector or tag.

On the server host, check the response to `machadmin -e`. The default log is `$MACHBASE_HOME/trc/machbase.trc`. Verify the log path for this installation, then follow the [step-by-step diagnosis](/dbms/troubleshooting/troubleshooting/) to compare records before and after the incident. After taking action, retest with the original account and inputs. Record the evidence of recovery and the measures to prevent recurrence.
