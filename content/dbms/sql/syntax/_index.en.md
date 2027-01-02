---
type: dbms
title: Find SQL syntax
weight: 10
toc: true
description: Check what constitutes one SQL request and which syntax and data types your table supports.
aliases:
  - /dbms/reference/sql/syntax/
  - /dbms-9.0/reference/sql/syntax/
---

{{< dbms_since >}}

**SQL syntax** specifies the keywords and arguments a statement accepts and their order. In a
syntax diagram, choose a path at each branch and skip optional parts when appropriate. A valid
statement may still require a particular table type or privilege.

## Which statement do you need? {#which-statement-do-you-need}

| Task | Common statements |
|---|---|
| Create and alter objects | [CREATE TABLE](/dbms/sql/syntax/ddl-syntax/#rail-create-table) · [INDEX](/dbms/sql/syntax/index-syntax/) · [VIEW](/dbms/sql/syntax/view-syntax/) |
| Share file locations | [STAGE](/dbms/sql/syntax/stage-syntax/) · [READ](/dbms/sql/syntax/read-syntax/) · [COPY](/dbms/sql/syntax/copy-syntax/) |
| Insert, update, or delete rows | [DML](/dbms/sql/syntax/dml-syntax/) · [VALIDATE](/dbms/sql/syntax/validate/) · [COPY](/dbms/sql/syntax/copy-syntax/) |
| Query and aggregate data | [SELECT](/dbms/sql/syntax/select-syntax/) · [WITH](/dbms/sql/syntax/cte-syntax/) · [OVER](/dbms/sql/syntax/window-function-over-syntax/) |
| Time-series processing | [JOIN](/dbms/sql/syntax/time-series-join-syntax/) · [SAMPLE BY](/dbms/sql/syntax/sample-fill-syntax/) · [LATEST ON](/dbms/sql/syntax/latest-on-syntax/) |
| Database administration | [Backup and restore](/dbms/sql/syntax/backup-restore-mount-syntax/) · [Session and system settings](/dbms/sql/syntax/system-session-alter-syntax/) |

[Browse syntax diagrams](/dbms/sql/grammar/) · [Data types](/dbms/sql/types/) · [Function reference](/dbms/sql/functions/)

## One SQL statement per request {#one-statement}

{{< dbms_version_status "changed" "v9.0.0" >}}

Send one statement per direct or prepared request. A second statement causes `ERR-02850`
(`42601`) before either runs. Semicolons inside strings and comments and empty separators do not
count as statements.

[String literals](/dbms/sql/syntax/string-literals/) · [INTERVAL](/dbms/sql/syntax/interval/) · [Version
changes](/dbms/reference/support-scope-constraints/compatibility-version/#upgrade90)

### Semicolons and batches {#semicolons-and-batches}

Version 9.0 rejects the entire request even if 8.x would have executed its last statement. Sending two INSERTs in a single request returns error 2850 and saves no rows. You can resend the statements individually on the same connection.

Each line is one request. The trailing separator is optional. Quoted identifiers and comments can
contain semicolons, so avoid splitting on that character alone.

```sql
SELECT 1;; -- trailing
SELECT 'a;b' AS "x;y";
SELECT E'a\n;b' /* ; */;
```

Use a prepared statement and array binds for repeated inputs. Register different updates one at a
time with JDBC addBatch() and run executeBatch().

## Supported SQL statements {#supported-sql-statements}

| Statement | Category | Description |
|------|------|------|
| [CREATE TABLE](/dbms/sql/syntax/ddl-syntax/#create-table) | DDL | Create LOG/TAG/LOOKUP/VOLATILE/TRANSACTION tables |
| [STAGE](/dbms/sql/syntax/stage-syntax/) | DDL · Privileges | Share locations and manage files and directories |
| [DROP TABLE](/dbms/sql/syntax/ddl-syntax/#drop-table) | DDL | Drop tables |
| [ALTER TABLE](/dbms/sql/syntax/ddl-syntax/#alter-table) | DDL | Add, drop, modify, or rename table columns |
| [TRUNCATE TABLE](/dbms/sql/syntax/ddl-syntax/#truncate-table) | DDL | Delete all table data |
| [CREATE INDEX](/dbms/sql/syntax/index-syntax/#create-index) | DDL | Conditional creation and index support by table type |
| [DROP INDEX](/dbms/sql/syntax/index-syntax/#drop-index) | DDL | Drop indexes |
| [CREATE ROLLUP](/dbms/sql/syntax/rollup-syntax/#create-rollup) | DDL | Create TAG ROLLUP definitions |
| [DROP ROLLUP / ALTER ROLLUP](/dbms/sql/syntax/rollup-syntax/#drop-rollup) | DDL | Delete and control ROLLUPs |
| [CREATE RETENTION](/dbms/sql/syntax/retention-syntax/#create-retention) | DDL | Create retention policies |
| [CREATE VIEW / DROP VIEW](/dbms/sql/syntax/view-syntax/) | DDL | Create and drop stored views |
| [CREATE TABLESPACE](/dbms/sql/syntax/ddl-syntax/#create-tablespace) | DDL | Create tablespaces |
| [INSERT INTO](/dbms/sql/syntax/dml-syntax/#insert-into) | DML | Insert single or multiple rows |
| [INSERT SELECT](/dbms/sql/syntax/dml-syntax/#insert-select) | DML | Insert query results into another table |
| [UPDATE](/dbms/sql/syntax/dml-syntax/#update) | DML | Modify TRANSACTION/LOOKUP/VOLATILE rows and correct TAG data with restricted predicates |
| [DELETE](/dbms/sql/syntax/dml-syntax/#delete) | DML | Delete table data |
| [LOAD DATA INFILE](/dbms/sql/syntax/load-data-infile-syntax/) | DML | Load CSV files directly |
| [SELECT](/dbms/sql/syntax/select-syntax/) | SELECT | Query data with JOIN, GROUP BY, ORDER BY, and LIMIT |
| [SAVEPOINT / ROLLBACK TO / RELEASE](/dbms/tables/transaction/transaction/#transaction-savepoints) | Transaction | Create, roll back to, and release savepoints in Standard |
| [WITH / CTE](/dbms/sql/syntax/cte-syntax/) | SELECT | Nonrecursive and recursive CTEs in Standard Edition |
| [set operator](/dbms/sql/syntax/set-operator-syntax/) | SELECT | Combining result sets with `UNION`, `UNION ALL`, `INTERSECT`, and `EXCEPT` |
| [SELECT hint](/dbms/sql/syntax/select-hint-syntax/) | SELECT | Optimizer and sampling hints given in a `/*+ ... */` block |
| [Named Bind Parameter](/dbms/sql/syntax/named-bind-parameter-syntax/) | Common SQL | Value parameters in `:name` form |
| [CAST](/dbms/sql/functions/functions-full/#cast) | SQL expression | Explicitly convert values to a specified type |
| [COPY FROM FILE](/dbms/sql/syntax/copy-syntax/#copy-from) | DML | Load files into a table |
| [VALIDATE](/dbms/sql/syntax/validate/) | DML | Check rows before loading |
| [COPY TO FILE](/dbms/sql/syntax/copy-syntax/) | DFE | Export query results with COPY |
| [SAVE DATA INTO](/dbms/sql/syntax/save-data-into-syntax/) | SELECT | Save query results to CSV |
| [BACKUP](/dbms/sql/syntax/backup-restore-mount-syntax/#backup) | Operations | Back up databases or tables |
| [RESTORE](/dbms/sql/syntax/backup-restore-mount-syntax/#restore) | Operations | Logical database restore and offline restore using `machadmin -r` |
| [MOUNT / UMOUNT DATABASE](/dbms/sql/syntax/backup-restore-mount-syntax/#mount-database) | Operations | Mount/unmount backup databases |
| [CREATE USER / DROP USER / ALTER USER](/dbms/sql/syntax/user-auth-syntax/#create-drop-alter-user) | Users | Create/drop users and change passwords |
| [GRANT / REVOKE](/dbms/sql/syntax/user-auth-syntax/#grant-revoke) | Users | Grant and revoke privileges |
| [AUTH KEY Management](/dbms/sql/syntax/user-auth-syntax/#auth-key) | Users | Register/manage public-key authentication keys |
| [ALTER SYSTEM](/dbms/sql/syntax/system-session-alter-syntax/#alter-system) | System | Session control, PVO Cache flush, license installation, and more |
| [ALTER SESSION](/dbms/sql/syntax/system-session-alter-syntax/#alter-session) | Sessions | Configure session parameters |
| [Time-Series JOIN](/dbms/sql/syntax/time-series-join-syntax/) | Analysis | ASOF, LT, NEAREST, INTERPOLATE, WINDOW, HORIZON, SPLICE |
| [LATEST ON](/dbms/sql/syntax/latest-on-syntax/) | Analysis | The latest observation per group |
| [SAMPLE BY / FILL](/dbms/sql/syntax/sample-fill-syntax/) | Analysis | Time-bucket aggregation and missing-data handling |
| [SUBSAMPLE](/dbms/sql/syntax/subsample-syntax/) | Analysis | Selecting source observations |
| [SOURCE / PROVENANCE](/dbms/sql/syntax/source-provenance-syntax/) | Analysis | Source IDs, clocks, and result evidence |
| [PIVOT](/dbms/sql/syntax/pivot-syntax/) | Analysis | Convert rows to columns |
| [ROWS frame](/dbms/sql/syntax/window-function-over-syntax/#rows-bnf) | Analysis | The full BNF of moving and cumulative aggregates and of frame bounds |
| [WINDOW FUNCTION (OVER)](/dbms/sql/syntax/window-function-over-syntax/) | Analysis | Window functions and OVER |
| [SERIES BY](/dbms/sql/syntax/series-syntax/) | Analysis | Group consecutive records meeting conditions |
| [SEARCH / ESEARCH / REGEXP](/dbms/sql/syntax/search-esearch-regexp-syntax/) | Search | Keyword-index-based text search |
| [ROLLUP REBUILD](/dbms/sql/syntax/rollup-rebuild-syntax/) | Operations | Recalculate ROLLUP results |
| [DATABASE](/dbms/sql/syntax/database-syntax/) | DDL/session | Create/select/drop logical databases and check status |
| [AUTO_INCREMENT](/dbms/sql/syntax/auto-increment-syntax/) | DDL | Generate 64-bit PRIMARY KEY values automatically |
| [EXEC procedure / SHOW ROLLUPGAP](/dbms/sql/syntax/execute-procedure-syntax/) | Control | Table flush/refresh and ROLLUP control/status |

## BNF conventions {#bnf-conventions}

This dictionary uses the following Backus–Naur Form (BNF) conventions.

| Notation | Meaning |
|------|------|
| `'keyword'` | SQL reserved word, case-insensitive |
| `name` | User-defined name |
| `( A \| B )` | Either A or B |
| `[ ... ]` | Optional element |
| `( ... )*` | Zero or more repetitions |
| `( ... )+` | One or more repetitions |
| `( ... )?` | Zero or one occurrence |


## AI vector search {#ai-vector-search}

{{< dbms_since "v9.0.0" >}}

- [The VECTOR type](/dbms/sql/types/vector/)
- [Vector, text, and Hybrid search](/dbms/sql/syntax/search-syntax/)
- [Recursive CTE](/dbms/sql/syntax/cte-syntax/#recursive-cte)

## Share and manage files with STAGE {#stage}

{{< dbms_since "v9.0.0" >}} Standard Edition

[STAGE commands and diagrams](/dbms/sql/syntax/stage-syntax/) · [Open a shared file](/dbms/stage/#shared) · [List and combine files](/dbms/stage/listing/) · [ALTER STAGE … FILE / DIRECTORY](/dbms/sql/syntax/stage-syntax/#file-actions)

## Direct file query with DFQ {#direct-file-query-with-dfq}

{{< dbms_since "v9.0.0" >}}

- [READ, SQL input, and READ_INFER](/dbms/sql/syntax/read-syntax/)
- [Options and runnable examples per format](/dbms/files/read/formats/)

## DFE · COPY {#dfe--copy}

{{< dbms_since "v9.0.0" >}}

[COPY TO FILE](/dbms/sql/syntax/copy-syntax/) · [DFE](/dbms/files/export/)

## STREAM SQL {#stream-sql}

{{< dbms_version_status "unsupported" "v8.7.0" >}} In 8.5 Standard Edition, `STREAM_CREATE` registered INSERT … SELECT jobs. `STREAM_START`, `STREAM_STOP`, `STREAM_EXECUTE`, and `STREAM_DROP` controlled them. Record the queries and schedules before moving the jobs to an application.

[STREAM SQL](/dbms-8.5/advanced-features/create-delete/) · [Migrate from 8.5](/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870)

## 9.0 Standard · BACKUP {#unified-backup}

[BACKUP TABLE](/dbms/sql/syntax/backup-restore-mount-syntax/#rail-backup-table) · [SHOW BACKUP](/dbms/sql/syntax/backup-restore-mount-syntax/#show-backup) · [VERIFY / DROP / RECLAIM](/dbms/sql/syntax/backup-restore-mount-syntax/#manage-backup) · [MOUNT TABLE](/dbms/sql/syntax/backup-restore-mount-syntax/#mount-table) · [BACKUP POLICY](/dbms/sql/syntax/backup-restore-mount-syntax/#policy)

[First backup](/dbms/backup/first/) · [Scope selection](/dbms/backup/scope/) · [Schedules](/dbms/backup/policy/)
