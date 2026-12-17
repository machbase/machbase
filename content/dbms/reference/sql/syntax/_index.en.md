---
type: docs
title: '20.1.1 SQL Syntax Dictionary'
weight: 10
toc: true
aliases:
  - /dbms-9.0/reference/sql/syntax/
---

{{< dbms_since >}}

The SQL Syntax Dictionary provides BNF notation and minimal examples for all SQL statements
supported by Machbase.

## One statement per request {#one-statement}

{{< dbms_version_status "changed" "v9.0.0" >}}

Send one statement per direct, prepared or Embedded request. A second statement causes `ERR-02850`
(`42601`) before either runs. Semicolons inside strings and comments and empty separators do not
count as statements.

[String literals](./string-literals/) · [INTERVAL](./interval/) · [Version
changes](../../support-scope-constraints/compatibility-version/#upgrade90)

### Semicolons and batches

A request that previously ran only its last statement is rejected in full in 9.0. Sending two
INSERTs together raises 2850 and writes no rows. Resubmit individually on the same connection.

Each line is one request. The trailing separator is optional. Quoted identifiers and comments can
contain semicolons, so avoid splitting on that character alone.

```sql
SELECT 1;; -- trailing
SELECT 'a;b' AS "x;y";
SELECT E'a\n;b' /* ; */;
```

Use a prepared statement and array binds for repeated inputs. Register different updates one at a
time with JDBC addBatch() and run executeBatch().

## Supported SQL Statements

| Statement | Category | Description |
|------|------|------|
| [CREATE TABLE](./ddl-syntax/#create-table) | DDL | Create LOG/TAG/LOOKUP/VOLATILE/TRANSACTION tables |
| [DROP TABLE](./ddl-syntax/#drop-table) | DDL | Drop tables |
| [ALTER TABLE](./ddl-syntax/#alter-table) | DDL | Change schemas: add/drop/modify/rename columns |
| [TRUNCATE TABLE](./ddl-syntax/#truncate-table) | DDL | Delete all table data |
| [CREATE INDEX](./index-syntax/#create-index) | DDL | Conditional creation and index support by table type |
| [DROP INDEX](./index-syntax/#drop-index) | DDL | Drop indexes |
| [CREATE ROLLUP](./rollup-syntax/#create-rollup) | DDL | Create TAG ROLLUP definitions |
| [DROP ROLLUP / ALTER ROLLUP](./rollup-syntax/#drop-rollup) | DDL | Delete and control ROLLUPs |
| [CREATE RETENTION](./retention-syntax/#create-retention) | DDL | Create retention policies |
| [CREATE VIEW / DROP VIEW](./view-syntax/) | DDL | Create and drop stored views |
| [CREATE TABLESPACE](./ddl-syntax/#create-tablespace) | DDL | Create tablespaces |
| [INSERT INTO](./dml-syntax/#insert-into) | DML | Insert single or multiple rows |
| [INSERT SELECT](./dml-syntax/#insert-select) | DML | Insert query results into another table |
| [UPDATE](./dml-syntax/#update) | DML | Modify TRANSACTION/LOOKUP/VOLATILE rows and correct TAG data with restricted predicates |
| [DELETE](./dml-syntax/#delete) | DML | Delete table data |
| [LOAD DATA INFILE](./load-data-infile-syntax/) | DML | Load CSV files directly |
| [SELECT](./select-syntax/) | SELECT | Query data with JOIN, GROUP BY, ORDER BY, and LIMIT |
| [SAVEPOINT / ROLLBACK TO / RELEASE](../../../rdb-table-usage/transaction/#transaction-savepoints) | Transaction | Create, roll back to, and release savepoints in Standard |
| [WITH / CTE](./cte-syntax/) | SELECT | Nonrecursive and recursive CTEs in Standard Edition |
| [Set operator](./set-operator-syntax/) | SELECT | Combining result sets with `UNION`, `UNION ALL`, `INTERSECT`, and `EXCEPT` |
| [SELECT hint](./select-hint-syntax/) | SELECT | Optimizer and sampling hints given in a `/*+ ... */` block |
| [Named Bind Parameter](./named-bind-parameter-syntax/) | Common SQL | Value parameters in `:name` form |
| [CAST](../functions/functions-full/#cast) | SQL expression | Explicitly convert values to a specified type |
| [COPY FROM FILE](./copy-syntax/#copy-from) | DML | Load files into a table |
| [VALIDATE](./validate/) | DML | Check rows before loading |
| [COPY TO FILE](./copy-syntax/) | DFE | Export query results with COPY |
| [SAVE DATA INTO](./save-data-into-syntax/) | SELECT | Save query results to CSV |
| [BACKUP](./backup-restore-mount-syntax/#backup) | Operations | Back up databases or tables |
| [RESTORE](./backup-restore-mount-syntax/#restore) | Operations | Logical database restore and offline restore using `machadmin -r` |
| [MOUNT / UMOUNT DATABASE](./backup-restore-mount-syntax/#mount-database) | Operations | Mount/unmount backup databases |
| [CREATE USER / DROP USER / ALTER USER](./user-auth-syntax/#create-drop-alter-user) | Users | Create/drop users and change passwords |
| [GRANT / REVOKE](./user-auth-syntax/#grant-revoke) | Users | Grant and revoke privileges |
| [AUTH KEY Management](./user-auth-syntax/#auth-key) | Users | Register/manage public-key authentication keys |
| [ALTER SYSTEM](./system-session-alter-syntax/#alter-system) | System | Session control, PVO Cache flush, license installation, and more |
| [ALTER SESSION](./system-session-alter-syntax/#alter-session) | Session | Configure session parameters |
| [Time-Series JOIN](./time-series-join-syntax/) | Analysis | ASOF, LT, NEAREST, INTERPOLATE, WINDOW, HORIZON, SPLICE |
| [LATEST ON](./latest-on-syntax/) | Analysis | The latest observation per group |
| [SAMPLE BY / FILL](./sample-fill-syntax/) | Analysis | Time-bucket aggregation and missing-data handling |
| [SUBSAMPLE](./subsample-syntax/) | Analysis | Selecting source observations |
| [SOURCE / PROVENANCE](./source-provenance-syntax/) | Analysis | Source IDs, clocks, and result evidence |
| [PIVOT](./pivot-syntax/) | Analysis | Convert rows to columns |
| [ROWS frame](./window-function-over-syntax/#rows-bnf) | Analysis | The full BNF of moving and cumulative aggregates and of frame bounds |
| [WINDOW FUNCTION (OVER)](./window-function-over-syntax/) | Analysis | Window functions and OVER |
| [SERIES BY](./series-syntax/) | Analysis | Group consecutive records meeting conditions |
| [SEARCH / ESEARCH / REGEXP](./search-esearch-regexp-syntax/) | Search | Keyword-index-based text search |
| [ROLLUP REBUILD](./rollup-rebuild-syntax/) | Operations | Recalculate ROLLUP results |
| [DATABASE](./database-syntax/) | DDL/session | Create/select/drop logical databases and check status |
| [AUTO_INCREMENT](./auto-increment-syntax/) | DDL | Generate 64-bit PRIMARY KEY values automatically |
| [EXEC procedure / SHOW ROLLUPGAP](./execute-procedure-syntax/) | Control | Table flush/refresh and ROLLUP control/status |


## BNF Conventions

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

## AI Vector Search

{{< dbms_since "v9.0.0" >}}

- [The VECTOR type](/dbms/reference/sql/types/vector/)
- [Vector, text, and Hybrid search](/dbms/reference/sql/syntax/search-syntax/)
- [Recursive CTE](/dbms/reference/sql/syntax/cte-syntax/#recursive-cte)

## Direct File Query with DFQ

{{< dbms_since "v9.0.0" >}}

- [READ, SQL input, and READ_INFER](./read-syntax/)
- [Options and runnable examples per format](/dbms/dfq/formats/)

## DFE · COPY

{{< dbms_since "v9.0.0" >}}

[COPY TO FILE](/dbms/reference/sql/syntax/copy-syntax/) · [DFE](/dbms/dfe/)

## STREAM SQL

{{< dbms_version_status "unsupported" "v8.7.0" >}} In 8.5 Standard Edition, `STREAM_CREATE` registered an INSERT … SELECT operation. Use `STREAM_START`, `STREAM_STOP`, `STREAM_EXECUTE` and `STREAM_DROP` to control it. Record the query and schedule before migrating it to an application.

[8.5 STREAM SQL](../../../../dbms-8.5/advanced-features/create-delete/) · [Migration from 8.5](../../../reference/support-scope-constraints/compatibility-version/#removed-features-870)
