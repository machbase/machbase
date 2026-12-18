---
type: dbms-v2
title: "Diagnose errors by operation"
weight: 110
toc: true
original: /dbms/reference/ai-agent-reference/error-resolution-map/
description: "Use the operation that failed to narrow down the cause behind a general error code."
nextstep: reference/error-codes
---

{{< dbms_since >}}

> I see `ERR-03038`, and even SYS cannot run SELECT. Should I change the account privileges?

For any 3038 error, first **look for `DBS storage` in the message**. In Express on 9.0 Standard, a storage check that reports `SELECT=blocked` prevents even SYS from querying the license view. Find the most recent successful check in the server log.

| Observation | Next steps |
|---|---|
| `DBS storage` and `SELECT=blocked` | Follow [Express storage diagnostics](/dbms-v2/troubleshooting/express-3038/) to compare the check time, path, limit and usage. |
| The last entry says `Failed to measure Express` | Check the preceding successful entry to see whether queries were allowed or blocked. |
| Error 3038 without `DBS storage` | Read the full message in the [error reference](/dbms-v2/reference/error-codes/) and check the [license conditions](/dbms-v2/operations/license/). |
| Cannot connect to the server | Start with [server and connection problems](/dbms-v2/troubleshooting/server-connection/) to distinguish address and port issues from authentication failures. |

After addressing storage usage, check for `SELECT=allowed` in the **next successful check** and verify that a query returns the expected results. A cleared warning or the deletion of some rows alone does not confirm that queries have resumed.

## Diagnose SQL execution {#diagnose-sql-execution}

{{< dbms_since "v9.0.0" >}}

| Error or symptom | First question to ask | Action |
|---|---|---|
| `ERR-02850` | Did you send multiple SQL statements in one request? | Send one statement at a time. Keep the same connection throughout the transaction. |
| `ERR-02851` | Is there enough information to determine the parameter type? | Use a [typed NULL or CAST](/dbms-v2/reference/ai-agent-reference/sdk-api-selection-rules/#resolve-ambiguous-inputs). |
| `ERR-02857` | Is a savepoint still active when you execute DDL? | Decide which changes to keep and which to undo, then resolve the savepoints and finish the transaction. |
| `ERR-02858` | Did you close the cursor for the preceding query? | Read the results you need, then close the cursor. |
| `ERR-02859` | Is an Append session still open? | Close the ingestion session and check the success and failure counts. |
| `ERR-03044` | Did you mistype the time zone name? | Check the [time zone setting](/dbms-v2/query/time-zones/). If the session change fails, the previous time zone stays in effect. |
| Rows remain after ROLLBACK | Did you run DDL after making the change? | Check the [result of the commit before DDL](/dbms-v2/tables/transaction/transaction/#ddl90) before deciding whether to retry. |
| Date differs by one day | Does the source include `Z` or a UTC offset? | Compare the input string, session time zone and output format for the same instant. |

The outcome differs depending on whether a savepoint, cursor or Append session blocked DDL before execution or the DDL failed after committing previous changes. Check both [where the error occurred](/dbms-v2/reference/error-codes/#sqlstate) and [which DDL changes took effect](/dbms-v2/tables/transaction/transaction/#ddl-outcome).

## Diagnostic steps {#diagnostic-steps}

1. Save the time of the error, the full `ERR-XXXXX` message, SQLSTATE and the failed SQL statement or command.
2. Record the server and SDK versions, edition, connection target, database, owner, table and relevant connection options. Remove passwords, authentication keys and sensitive input values from any copy you share externally.
3. Check both the error number and the message in the [error reference](/dbms-v2/reference/error-codes/).
4. Find the failed operation in the table below and follow the checks in [Troubleshooting](/dbms-v2/troubleshooting/).
5. Verify the result under the same conditions. If the connection dropped during a write, check which rows were already stored before deciding what to resubmit.

| Symptom | First step for each symptom |
|---|---|
| [Server, authentication and connections](/dbms-v2/troubleshooting/server-connection/) | Record local and remote connection results separately. |
| [Ingestion, Append and files](/dbms-v2/troubleshooting/item/) | Distinguish the number of source rows, where rejections occurred and the rows that succeeded. |
| [Queries, performance and memory](/dbms-v2/troubleshooting/performance/) | With the same input, measure query time and the time to receive results separately. |
| [Backup/Recovery](/dbms-v2/troubleshooting/recovery-backup/) | Check the backup image path and point in time, then compare the restored row count with the original count at that time. |
| [Cluster](/dbms-v2/troubleshooting/cluster/) | Check the connected Broker separately from the nodes that store and replicate the data. |

For example, `SQLSTATE 21000` can indicate that a single-row subquery returned multiple rows or that time-series candidates tied. If the product error is `ERR-02391`, check [tied candidates and selection criteria](/dbms-v2/troubleshooting/tie-conflict/). The shared classification alone is insufficient to choose the same SQL fix for both cases.
