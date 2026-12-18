---
type: dbms-v2
toc: true
title: Stream readings with SDK Append
weight: 20
description: For continuous sensor data, track how many rows the application sends and how many the server accepts.
---

{{< dbms_since >}}

## How a collector processes one batch {#how-a-collector-processes-one-batch}

{{< v2-path "Process a batch" "Connect" "Check target columns" "Send rows" "flush·close" "Reconcile successes and failures" >}}

Ten sensors each produce a row per second. In a minute, the collector reads 600 rows. Before recording 600 successful inserts, account for network errors, type conversion failures, table constraints, and buffer handling.

| Stage | What to record |
|---|---|
| Collection | Device key, first and last sequence numbers, and source row count |
| Open Append | Database and target name, column order, and types |
| Send rows | SDK return values, error callbacks, and source positions of failed rows |
| Close | Flush and close results, rows accepted and rejected |
| Reconciliation | Time range and source keys found in the database, plus rows to retry |

## Choose an SDK {#choose-an-sdk}

Check the target table and server version in the [language support matrix](/dbms-v2/connect/sdk-support-scope/). For example, see the JDBC [Append API](/dbms-v2/connect/jdbc/append-api/) for column mapping and closing an Append session. For waveforms or a subset of columns, check [selected columns and arrays](/dbms-v2/connect/data-input-load-export/array-append/).

## Recover from failure {#recover-from-failure}

The server may have processed the last request before the connection dropped. Compare stored rows by device and sequence number and retry only the missing range. Check the SDK result for Append errors. They are not added automatically to [V$INSERT_ERRORS](/dbms-v2/reference/system-catalog/virtual-table-full/#insert-errors), which covers SQL loads.
