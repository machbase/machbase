---
type: dbms-v2
toc: true
title: Diagnose errors and retry safely
weight: 70
description: Check the operation status first. Exclude rows already stored before preparing a retry.
---

{{< dbms_since "v9.0.0" >}} Standard

## Check the execution result {#check-the-execution-result}

On the same physical connection, run these queries immediately after `VALIDATE` or `ON ERROR IGNORE`. Diagnostics from an earlier operation can remain after a normal load or a failure during preparation.

```sql
SELECT execution_id, operation, target_table, status, apply_status,
       read_rejected, target_rejected, inserted_rows
FROM V$INSERT_RESULT;
```

| APPLY_STATUS and, where needed, STATUS | Next action |
|---|---|
| NOT_APPLIED + VALID | Only validation passed. Load the data after confirming the target and row count. |
| NOT_APPLIED + INVALID | Review the rejection reason, fix the source, and validate again with the same settings. |
| PENDING_COMMIT | On this connection, decide whether to commit or roll back the valid rows. |
| COMMITTED or APPLIED | Prepare only rejected rows. Exclude keys already stored. |
| ROLLED_BACK | Check which changes were rolled back and inspect the data before retrying. |
| PARTIAL or UNKNOWN | Inspect keys, counts, and timestamps in the target before considering a full reload. |

Review the [columns and retention limits](/dbms-v2/reference/system-catalog/virtual-table-full/#insert-errors) of the three diagnostic views and [locate the rejected rows](/dbms-v2/files/read/troubleshooting/#load-errors) to find the cause.

## Build a retry file {#build-a-retry-file}

1. For read errors, identify the file and the starting line of the record.
2. Distinguish duplicate keys within the input from conflicts with existing rows. Use your business rules to decide which row to keep.
3. Save only corrected rows in a separate file and validate it. If another session inserts the same keys, repeat the comparison.
4. After loading, verify the expected number of distinct keys and readings against the entire source.

If you use a connection pool, save [diagnostics and preview data](/dbms-v2/sql/syntax/system-session-alter-syntax/#insert-preview) and clear them before returning the connection. Follow the [five-row retry exercise](/dbms-v2/ingestion/validate-load/).
