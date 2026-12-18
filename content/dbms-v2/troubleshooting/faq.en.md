---
type: dbms-v2
toc: true
title: "Find a symptom or error code"
weight: 1
description: "Start with a check that distinguishes expected behavior from a failure. Record the current state before retrying an important write."
---

## Connections and queries {#connections-and-queries}

| Symptom | First check | Next steps |
|---|---|---|
| Cannot connect to the server. | Startup state, address, port and the account’s target database | [Connection and authentication](/dbms-v2/troubleshooting/server-connection/) |
| SELECT fails even for SYS with error 3038. | Look for `DBS storage` and `SELECT=blocked` in the trace. | [Diagnose Express and check again](/dbms-v2/troubleshooting/express-3038/) |
| DBS usage appears below 80 GiB. | Compare the four `V$STORAGE` categories with total logical size. | [How capacity is calculated](/dbms-v2/operations/license/) |
| Disk usage stays the same after deleting rows. | Distinguish row counts, internally reusable space and file size. | [Memory and disk budgets](/dbms-v2/architecture/resources/) |
| Error 2850 when sending statements together | Number of SQL statements in one execution request | [One statement per request](/dbms-v2/sql/syntax/#one-statement) |

## Ingestion, loading and transactions {#ingestion-loading-and-transactions}

| Symptom | First check | Next steps |
|---|---|---|
| New rows are missing just after INSERT. | Server time, measurement time, bound parameters for the range and transaction boundaries | [Query visibility](/dbms-v2/architecture/visibility/) |
| Only 2 of 5 CSV records were loaded. | Check read-stage and target-stage rejections separately. | [Retry a load](/dbms-v2/ingestion/validate-load/) |
| Cannot locate rejected rows in the file. | Check `SOURCE` and `START_LINE`. | [File error locations](/dbms-v2/files/read/troubleshooting/#load-errors) |
| The error view is empty or shows previous values. | Check whether you ran validation or IGNORE on this physical connection. | [Session diagnostics](/dbms-v2/files/read/clients/#validate-client) |
| Blank CSV fields and NULL give different counts. | NULL options, target storage format and empty string literals | [Compare empty values](/dbms-v2/ingestion/quality/) |
| Rows remain after ROLLBACK. | Check whether DDL ran earlier. | [Commit before DDL](/dbms-v2/tables/transaction/transaction/#ddl90) |

## Analysis results {#analysis-results}

| Symptom | First check | Next steps |
|---|---|---|
| Timestamps differ by nine hours. | UTC, session time zone and input offset | [Convert local times](/dbms-v2/query/time-zones/) |
| ERR-02391 | Number of candidates with the same key and time | [How to break ties](/dbms-v2/troubleshooting/tie-conflict/) |
| ERR-02392 | Actual tables read by the anchor and recursive terms | [Recursive CTE input restrictions](/dbms-v2/reference/error-codes/#recursive-input) |
| The energy total for one building is doubled. | Check whether two units share a meter. | [How IN and JOIN differ](/dbms-v2/cookbook/building/) |
| A query exceeds its memory limit. | Input row counts for filters, sorts or joins, and concurrency | [Query diagnostics](/dbms-v2/troubleshooting/performance/) |
| A query reads the full range despite an index. | Actual time and key conditions and the execution plan | [Check indexes](/dbms-v2/operations/tuning/index-tuning/) |
| ROLLUP results appear late. | Aggregation target, refresh interval and unprocessed intervals | [ROLLUP Problems](/dbms-v2/troubleshooting/rollup/) |

## Recovery and distributed operations {#recovery-and-distributed-operations}

| Symptom | First check | Next steps |
|---|---|---|
| Cannot find an existing table after a restore. | Restore exit code, target home and database name | [Check a restore](/dbms-v2/cookbook/check-restore/) |
| Error 1654 during an incremental TAG backup | Check whether the previous image covers a limited time range. | [Incremental chain](/dbms-v2/operations/admin/backup-restore-mount/#backup-practice) |
| Only some Cluster nodes are unresponsive. | Node roles, connection state and replication status | [Cluster recovery](/dbms-v2/troubleshooting/cluster/) |

For errors outside this list, use the [error number search](/dbms-v2/reference/error-codes/) and check [what to send to technical support](/dbms-v2/troubleshooting/troubleshooting/).
