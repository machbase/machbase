---
type: dbms-v2
toc: true
title: Data visibility after inserts
weight: 40
description: Check when the device finished sending, when the DB processed the write, and when the row appeared in query results.
---

{{< dbms_since >}}

## Why is the chart empty when the collector reports success? {#why-is-the-chart-empty-when-the-collector-reports-success}

A reading received at 10:01 may have a device timestamp of 09:59. A chart filtered to **measurement times** since 10:00 will omit it. Check the time range before diagnosing an ingestion delay.

{{< v2-path "Check ingestion" "Check the device clock" "Send and check for errors" "Inspect the target table" "Compare query filters" >}}

| Checkpoint | Common misconception | Retrieval method |
|---|---|---|
| Ingestion buffer | Every row marked as sent by the app has been stored. | Compare SDK success and failure counts, error callbacks, and the results of flush and close. |
| Query | If the last row appears, all query paths can see it immediately. | Retry with the same name, time zone, and half-open interval. Record the reference time. |
| TAG | All access paths show the same latest data immediately after an insert. | If a latest-row lookup and a time filter disagree, recheck after a short interval. Collect diagnostics if the discrepancy persists. |
| TRANSACTION | Session B can read uncommitted rows from session A. | Compare the transaction start and commit times with the scope of the read. |

`TABLE_FLUSH` does not guarantee visibility to all concurrent queries. Also, a join across storage engines may read different snapshots. For example, the asset hierarchy may stay unchanged in a transaction while new TAG readings become visible.

## Commit boundaries around DDL {#commit-boundaries-around-ddl}

{{< dbms_since "v9.0.0" >}}

In Standard Edition, some DDL statements commit pending TRANSACTION changes before execution. If the DDL fails, check whether earlier changes remain. When an active savepoint, open cursor, or Append handle causes rejection before execution, there is no preceding commit. See [Diagnostics after an error](/dbms-v2/reference/error-codes/#additional-ddl-diagnostics).

{{< v2-lab "txn" "Row states before and after CREATE TABLE in a transaction" >}}

[Transactions and DDL](/dbms-v2/tables/transaction/transaction/#ddl90) · [Recursive traversal and TAG](/dbms-v2/cookbook/building/) · [Ingestion diagnostics](/dbms-v2/troubleshooting/item/)
