---
type: dbms-v2
title: Find SQL syntax
weight: 10
toc: true
original: /dbms/reference/sql/syntax/
description: Check what constitutes one SQL request and which syntax and data types your table supports.
---

{{< dbms_since >}}

## Which statement do you need? {#which-statement-do-you-need}

| Task | Common statements |
|---|---|
| Create and alter objects | [CREATE TABLE](/dbms-v2/sql/syntax/ddl-syntax/#rail-create-table) · [INDEX](/dbms-v2/sql/syntax/index-syntax/) · [VIEW](/dbms-v2/sql/syntax/view-syntax/) |
| Insert, update, or delete rows | [DML](/dbms-v2/sql/syntax/dml-syntax/) · [VALIDATE](/dbms-v2/sql/syntax/validate/) · [COPY](/dbms-v2/sql/syntax/copy-syntax/) |
| Query and aggregate data | [SELECT](/dbms-v2/sql/syntax/select-syntax/) · [WITH](/dbms-v2/sql/syntax/cte-syntax/) · [OVER](/dbms-v2/sql/syntax/window-function-over-syntax/) |
| Time-series processing | [JOIN](/dbms-v2/sql/syntax/time-series-join-syntax/) · [SAMPLE BY](/dbms-v2/sql/syntax/sample-fill-syntax/) · [LATEST ON](/dbms-v2/sql/syntax/latest-on-syntax/) |
| Database administration | [Backup and restore](/dbms-v2/sql/syntax/backup-restore-mount-syntax/) · [Session and system settings](/dbms-v2/sql/syntax/system-session-alter-syntax/) |

[Browse syntax diagrams](/dbms-v2/sql/grammar/) · [Data types](/dbms-v2/sql/types/) · [Function reference](/dbms-v2/sql/functions/)

## One SQL statement per request {#one-statement}

{{< dbms_version_status "changed" "v9.0.0" >}}

Send one statement per direct, prepared or Embedded request. A second statement causes `ERR-02850`
(`42601`) before either runs. Semicolons inside strings and comments and empty separators do not
count as statements.

[String literals](/dbms-v2/sql/syntax/string-literals/) · [INTERVAL](/dbms-v2/sql/syntax/interval/) · [Version
changes](/dbms-v2/reference/support-scope-constraints/compatibility-version/#upgrade90)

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
| [CREATE TABLE](/dbms-v2/sql/syntax/ddl-syntax/#create-table) | DDL | Create LOG/TAG/LOOKUP/VOLATILE/TRANSACTION tables |
| [DROP TABLE](/dbms-v2/sql/syntax/ddl-syntax/#drop-table) | DDL | Drop tables |
| [ALTER TABLE](/dbms-v2/sql/syntax/ddl-syntax/#alter-table) | DDL | Add, drop, modify, or rename table columns |
| [TRUNCATE TABLE](/dbms-v2/sql/syntax/ddl-syntax/#truncate-table) | DDL | Delete all table data |
| [CREATE INDEX](/dbms-v2/sql/syntax/index-syntax/#create-index) | DDL | Conditional creation and index support by table type |
| [DROP INDEX](/dbms-v2/sql/syntax/index-syntax/#drop-index) | DDL | Drop indexes |
| [CREATE ROLLUP](/dbms-v2/sql/syntax/rollup-syntax/#create-rollup) | DDL | Create TAG ROLLUP definitions |
| [DROP ROLLUP / ALTER ROLLUP](/dbms-v2/sql/syntax/rollup-syntax/#drop-rollup) | DDL | Delete and control ROLLUPs |
| [CREATE RETENTION](/dbms-v2/sql/syntax/retention-syntax/#create-retention) | DDL | Create retention policies |
| [CREATE VIEW / DROP VIEW](/dbms-v2/sql/syntax/view-syntax/) | DDL | Create and drop stored views |
| [CREATE TABLESPACE](/dbms-v2/sql/syntax/ddl-syntax/#create-tablespace) | DDL | Create tablespaces |
| [INSERT INTO](/dbms-v2/sql/syntax/dml-syntax/#insert-into) | DML | Insert single or multiple rows |
| [INSERT SELECT](/dbms-v2/sql/syntax/dml-syntax/#insert-select) | DML | Insert query results into another table |
| [UPDATE](/dbms-v2/sql/syntax/dml-syntax/#update) | DML | Modify TRANSACTION/LOOKUP/VOLATILE rows and correct TAG data with restricted predicates |
| [DELETE](/dbms-v2/sql/syntax/dml-syntax/#delete) | DML | Delete table data |
| [LOAD DATA INFILE](/dbms-v2/sql/syntax/load-data-infile-syntax/) | DML | Load CSV files directly |
| [SELECT](/dbms-v2/sql/syntax/select-syntax/) | SELECT | Query data with JOIN, GROUP BY, ORDER BY, and LIMIT |
| [SAVEPOINT / ROLLBACK TO / RELEASE](/dbms-v2/tables/transaction/transaction/#transaction-savepoints) | Transaction | Create, roll back to, and release savepoints in Standard |
| [WITH / CTE](/dbms-v2/sql/syntax/cte-syntax/) | SELECT | Nonrecursive and recursive CTEs in Standard Edition |
| [set operator](/dbms-v2/sql/syntax/set-operator-syntax/) | SELECT | Combining result sets with `UNION`, `UNION ALL`, `INTERSECT`, and `EXCEPT` |
| [SELECT hint](/dbms-v2/sql/syntax/select-hint-syntax/) | SELECT | Optimizer and sampling hints given in a `/*+ ... */` block |
| [Named Bind Parameter](/dbms-v2/sql/syntax/named-bind-parameter-syntax/) | Common SQL | Value parameters in `:name` form |
| [CAST](/dbms-v2/sql/functions/functions-full/#cast) | SQL expression | Explicitly convert values to a specified type |
| [COPY FROM FILE](/dbms-v2/sql/syntax/copy-syntax/#copy-from) | DML | Load files into a table |
| [VALIDATE](/dbms-v2/sql/syntax/validate/) | DML | Check rows before loading |
| [COPY TO FILE](/dbms-v2/sql/syntax/copy-syntax/) | DFE | Export query results with COPY |
| [SAVE DATA INTO](/dbms-v2/sql/syntax/save-data-into-syntax/) | SELECT | Save query results to CSV |
| [BACKUP](/dbms-v2/sql/syntax/backup-restore-mount-syntax/#backup) | Operations | Back up databases or tables |
| [RESTORE](/dbms-v2/sql/syntax/backup-restore-mount-syntax/#restore) | Operations | Logical database restore and offline restore using `machadmin -r` |
| [MOUNT / UMOUNT DATABASE](/dbms-v2/sql/syntax/backup-restore-mount-syntax/#mount-database) | Operations | Mount/unmount backup databases |
| [CREATE USER / DROP USER / ALTER USER](/dbms-v2/sql/syntax/user-auth-syntax/#create-drop-alter-user) | Users | Create/drop users and change passwords |
| [GRANT / REVOKE](/dbms-v2/sql/syntax/user-auth-syntax/#grant-revoke) | Users | Grant and revoke privileges |
| [AUTH KEY Management](/dbms-v2/sql/syntax/user-auth-syntax/#auth-key) | Users | Register/manage public-key authentication keys |
| [ALTER SYSTEM](/dbms-v2/sql/syntax/system-session-alter-syntax/#alter-system) | System | Session control, PVO Cache flush, license installation, and more |
| [ALTER SESSION](/dbms-v2/sql/syntax/system-session-alter-syntax/#alter-session) | Sessions | Configure session parameters |
| [Time-Series JOIN](/dbms-v2/sql/syntax/time-series-join-syntax/) | Analysis | ASOF, LT, NEAREST, INTERPOLATE, WINDOW, HORIZON, SPLICE |
| [LATEST ON](/dbms-v2/sql/syntax/latest-on-syntax/) | Analysis | The latest observation per group |
| [SAMPLE BY / FILL](/dbms-v2/sql/syntax/sample-fill-syntax/) | Analysis | Time-bucket aggregation and missing-data handling |
| [SUBSAMPLE](/dbms-v2/sql/syntax/subsample-syntax/) | Analysis | Selecting source observations |
| [SOURCE / PROVENANCE](/dbms-v2/sql/syntax/source-provenance-syntax/) | Analysis | Source IDs, clocks, and result evidence |
| [PIVOT](/dbms-v2/sql/syntax/pivot-syntax/) | Analysis | Convert rows to columns |
| [ROWS frame](/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf) | Analysis | The full BNF of moving and cumulative aggregates and of frame bounds |
| [WINDOW FUNCTION (OVER)](/dbms-v2/sql/syntax/window-function-over-syntax/) | Analysis | Window functions and OVER |
| [SERIES BY](/dbms-v2/sql/syntax/series-syntax/) | Analysis | Group consecutive records meeting conditions |
| [SEARCH / ESEARCH / REGEXP](/dbms-v2/sql/syntax/search-esearch-regexp-syntax/) | Search | Keyword-index-based text search |
| [ROLLUP REBUILD](/dbms-v2/sql/syntax/rollup-rebuild-syntax/) | Operations | Recalculate ROLLUP results |
| [DATABASE](/dbms-v2/sql/syntax/database-syntax/) | DDL/session | Create/select/drop logical databases and check status |
| [AUTO_INCREMENT](/dbms-v2/sql/syntax/auto-increment-syntax/) | DDL | Generate 64-bit PRIMARY KEY values automatically |
| [EXEC procedure / SHOW ROLLUPGAP](/dbms-v2/sql/syntax/execute-procedure-syntax/) | Control | Table flush/refresh and ROLLUP control/status |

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

- [The VECTOR type](/dbms-v2/sql/types/vector/)
- [Vector, text, and Hybrid search](/dbms-v2/sql/syntax/search-syntax/)
- [Recursive CTE](/dbms-v2/sql/syntax/cte-syntax/#recursive-cte)

## Direct file query with DFQ {#direct-file-query-with-dfq}

{{< dbms_since "v9.0.0" >}}

- [READ, SQL input, and READ_INFER](/dbms-v2/sql/syntax/read-syntax/)
- [Options and runnable examples per format](/dbms-v2/files/read/formats/)

## DFE · COPY {#dfe--copy}

{{< dbms_since "v9.0.0" >}}

[COPY TO FILE](/dbms-v2/sql/syntax/copy-syntax/) · [DFE](/dbms-v2/files/export/)

## STREAM SQL {#stream-sql}

{{< dbms_version_status "unsupported" "v8.7.0" >}} In 8.5 Standard Edition, `STREAM_CREATE` registered INSERT … SELECT jobs. `STREAM_START`, `STREAM_STOP`, `STREAM_EXECUTE`, and `STREAM_DROP` controlled them. Record the queries and schedules before moving the jobs to an application.

[STREAM SQL](/dbms-8.5/advanced-features/create-delete/) · [Migrate from 8.5](/dbms-v2/reference/support-scope-constraints/compatibility-version/#removed-features-870)
