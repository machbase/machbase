---
type: dbms
title: SQL reference
weight: 120
toc: true
description: Look up syntax by keyword or find a function for a calculation. Check support for the type of table you use.
aliases:
  - /neo/sql/
  - /dbms/reference/sql/
  - /dbms-9.0/reference/sql/
---

**SQL (Structured Query Language)** defines database structures, reads and changes data, and
manages access. To calculate an hourly sensor average, specify the table, time range and
aggregation in SQL. The server plans how to obtain the result.

| Task | Category | Common commands |
|---|---|---|
| Define tables and indexes | Data definition (DDL) | `CREATE`, `ALTER`, `DROP` |
| Add, change or remove rows | Data manipulation (DML) | `INSERT`, `UPDATE`, `DELETE` |
| Select and aggregate rows | Query | `SELECT` |
| Grant or revoke access | Data control (DCL) | `GRANT`, `REVOKE` |
| Confirm or undo changes | Transaction control (TCL) | `COMMIT`, `ROLLBACK` |

Table types differ in the updates and transaction controls they support. Machbase provides
`SAMPLE BY` for interval statistics and `LATEST ON` for the last observation per sensor.

{{< dbms_since >}} This reference covers core SQL and extensions by release. Check the version shown for each feature before running a statement.

To run SQL in the Neo web interface, plot the results or download a CSV, see the [Neo SQL editor](/neo/getting-started/sql-editor/).

On a standalone DBMS, [connect with machsql](/dbms/getting-started/quick-start/#connect) and
[compare pump readings and aggregates](/dbms/getting-started/pump/).
The Neo guide covers [TQL processing](/neo/processing/) and [JSH modules](/neo/jsh/modules/).

See ROW_NUMBER in minute bars, LEAD in stop durations and LAG in meter resets.
Start from a complete query, then look up its syntax.

{{< sector-links "analyze" >}}

## Quick links {#quick-links}

{{< dbms-cards >}}
sql/grammar|SQL syntax diagrams|Follow the lines through optional clauses, alternatives, and comma-separated lists
sql/syntax|SQL syntax|Create tables, query and change data, and make backups
sql/functions|Function reference|Find a function by name or calculation and compare inputs and results
sql/types|Data types|Check ranges, precision, NULL handling, and support by table type
reference/error-codes|Error codes|Find an error message and the checks to run
reference/sqlstate|SQLSTATE|Look up the five-character status code returned by the driver
{{< /dbms-cards >}}

## Choose by task {#choose-by-task}

| What you need to do | Syntax to start with | Related topics |
|---|---|---|
| Design a new table | [CREATE TABLE](/dbms/sql/syntax/ddl-syntax/#rail-create-table) | [Choose a table](/dbms/tables/) · [Data types](/dbms/sql/types/) |
| Share a location by name | [STAGE](/dbms/sql/syntax/stage-syntax/) | [Access privileges](/dbms/stage/privileges/) |
| Validate and load a file | [VALIDATE](/dbms/sql/syntax/validate/) · [COPY FROM FILE](/dbms/sql/syntax/copy-syntax/#copy-from) | [Rejected rows](/dbms/files/read/troubleshooting/#load-errors) |
| Align sensor readings in time | [Time-Series JOIN](/dbms/sql/syntax/time-series-join-syntax/) | [Compare seven methods](/dbms/query/joins/) |
| Traverse a hierarchy | [WITH RECURSIVE](/dbms/sql/syntax/cte-syntax/) | [Usage by building](/dbms/cookbook/building/) |
| Save analysis results | [COPY TO FILE](/dbms/sql/syntax/copy-syntax/#copy-to) | [File formats](/dbms/files/export/formats/) |
| Search by name and time range | [SELECT](/dbms/sql/syntax/select-syntax/) | [Hints](/dbms/sql/syntax/select-hint-syntax/) · [Relative time](/dbms/sql/relative-time/) · [ROWID](/dbms/sql/rowid/) |
| Grant read access | [GRANT](/dbms/sql/syntax/user-auth-syntax/) | [Access control](/dbms/operations/security/) |
| Commit or roll back changes | [Transactions](/dbms/tables/transaction/transaction/) | [Implicit commit before DDL](/dbms/tables/transaction/transaction/#ddl90) |

## Before running SQL {#before-running-sql}

PUT and GET are [machsql commands](/dbms/reference/command-line-tools/machsql/#put). Applications call dedicated APIs. [Native SDK transfers](/dbms/connect/stage-transfer/)

- **Requests** {{< dbms_version_status "changed" "v9.0.0" >}} Send one SQL statement per SDK execution request. Have the script runner read one statement at a time.
- **Combining results** Use [UNION ALL](/dbms/sql/syntax/set-operator-syntax/) to concatenate result sets. You can also use `UNION` within a recursive definition.
- **Continuous ingestion** [Append](/dbms/connect/data-input-load-export/) is an SDK API for ingestion. For individual rows, see [INSERT](/dbms/sql/syntax/dml-syntax/).
- **Text search** [SEARCH, ESEARCH, and REGEXP](/dbms/sql/syntax/search-esearch-regexp-syntax/) on LOG tables and [vector and keyword searches](/dbms/sql/syntax/search-syntax/) on TRANSACTION tables use different targets and indexes.
- **TAG** Start with BASETIME, METADATA, [SERIES BY](/dbms/sql/syntax/series-syntax/), and [ROLLUP](/dbms/sql/syntax/rollup-syntax/).
