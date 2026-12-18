---
type: dbms-v2
toc: true
title: "Error 3038 when DBS storage limits block queries"
weight: 2
description: "First check for “DBS storage” in the error message. Other license violations can also return 3038."
nextstep: operations/license
---

## 1. Check whether queries work {#1-check-whether-queries-work}

| Symptom | Next action |
|---|---|
| SELECT succeeds. | Check the last successful measurement in [License and capacity](/dbms-v2/operations/license/). |
| Even SYS cannot run SELECT. | Check the server log below to find the query access decision. The block also prevents you from querying the license view. |
| Cannot connect to the server at all. | Start with [Server startup and authentication](/dbms-v2/troubleshooting/server-connection/). |

## 2. Find the last successful check {#2-find-the-last-successful-check}

This example covers Express on 9.0 Standard. If your Linux server uses the default trace directory, run this on the server.

```bash
grep -E 'DBS storage|Failed to measure Express' "$MACHBASE_HOME/trc/machbase.trc" | tail -n 5
```

```text
[MM-WARN] EXPRESS DBS storage used>80.00 GiB, base=64.00 GiB, warning=48.00 GiB, limit=80.00 GiB, SELECT=blocked
```

- `used>80.00 GiB` means usage exceeded the limit. The scan stops as soon as the limit is exceeded, so this value cannot tell you the exact total.
- `MM-WARN` indicates a warning. Read the value after `SELECT` to tell whether queries are blocked.
- If the last entry says `Failed to measure Express`, look farther back for the preceding successful check. A failed measurement leaves the previous decision in effect.

## 3. Why reported usage can look low {#3-why-reported-usage-can-look-low}

Suppose the combined size of table, index, DW and KV files is 59.63 GiB and the reported total for DBS is 106 GB. The default Express limit is 80 GiB, about 85.9 GB. Even though those four categories are below the limit, the total logical size of DBS can exceed it. Check `DBS_PATH` for files missing from that sum, such as `transaction.store`. Because the measurement times and units differ, you cannot attribute the entire difference to a single file.

## 4. Free space safely and resume queries {#4-free-space-safely-and-resume-queries}

{{< v2-path "Recovery sequence" "Control incoming data" "Check backups" "Clean up through the DB" "Verify a successful check" "Retry the query" >}}

1. Writes are still possible while queries are blocked. Reduce ingestion if needed.
2. Check how long you need to retain data and verify backup status first. Use [retention policies](/dbms-v2/operations/admin/policy-data-retention/) and the deletion procedure for the table type.
3. Confirm that the next check records `SELECT=allowed`. The number of deleted rows alone cannot predict how much the actual files will shrink.
4. Query `V$LICENSE_INFO` again on the existing connection. Once usage is at or below the limit, you do not need to restart or reconnect.

> **Never delete files inside DBS directly from the operating system.** Cleaning up only other paths does not reduce DBS usage.

## 5. What to send support if queries remain blocked {#5-what-to-send-support-if-queries-remain-blocked}

- Server build, license type, effective base capacity and actual DBS path
- Error time, last successful check time and logs showing `used`, `base`, `limit` and `SELECT`
- Cleanup time, subsequent measurement failures, retry times and results

Some earlier builds check about once an hour. Verify the log format and whether the restriction applies to SYS on your build. If you need to keep all the original data, discuss adjusting the licensed capacity with your administrator. Omit passwords and the contents of the license file from diagnostics.
