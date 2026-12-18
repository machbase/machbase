---
type: dbms-v2
title: SQL reference
weight: 120
toc: true
original: /dbms/reference/sql/
description: Look up syntax by keyword or find a function for a calculation. Check support for the type of table you use.
---

{{< dbms_since >}} This reference covers core SQL and extensions by release. Check the version shown for each feature before running a statement.

## Quick links {#quick-links}

{{< v2-cards >}}
sql/grammar|SQL syntax diagrams|Follow the lines through optional clauses, alternatives, and comma-separated lists
sql/syntax|SQL syntax|Create tables, query and change data, and make backups
sql/functions|Function reference|Find a function by name or calculation and compare inputs and results
sql/types|Data types|Check ranges, precision, NULL handling, and support by table type
reference/error-codes|Error codes|Find an error message and the checks to run
reference/sqlstate|SQLSTATE|Look up the five-character status code returned by the driver
{{< /v2-cards >}}

## Choose by task {#choose-by-task}

| What you need to do | Syntax to start with | Related topics |
|---|---|---|
| Design a new table | [CREATE TABLE](/dbms-v2/sql/syntax/ddl-syntax/#rail-create-table) | [Choose a table](/dbms-v2/tables/) · [Data types](/dbms-v2/sql/types/) |
| Validate and load a file | [VALIDATE](/dbms-v2/sql/syntax/validate/) · [COPY FROM FILE](/dbms-v2/sql/syntax/copy-syntax/#copy-from) | [Rejected rows](/dbms-v2/files/read/troubleshooting/#load-errors) |
| Align sensor readings in time | [Time-Series JOIN](/dbms-v2/sql/syntax/time-series-join-syntax/) | [Compare seven methods](/dbms-v2/query/joins/) |
| Traverse a hierarchy | [WITH RECURSIVE](/dbms-v2/sql/syntax/cte-syntax/) | [Usage by building](/dbms-v2/cookbook/building/) |
| Save analysis results | [COPY TO FILE](/dbms-v2/sql/syntax/copy-syntax/#copy-to) | [File formats](/dbms-v2/files/export/formats/) |
| Search by name and time range | [SELECT](/dbms-v2/sql/syntax/select-syntax/) | [Hints](/dbms-v2/sql/syntax/select-hint-syntax/) · [Relative time](/dbms-v2/sql/relative-time/) · [ROWID](/dbms-v2/sql/rowid/) |
| Grant read access | [GRANT](/dbms-v2/sql/syntax/user-auth-syntax/) | [Access control](/dbms-v2/operations/security/) |
| Commit or roll back changes | [Transactions](/dbms-v2/tables/transaction/transaction/) | [Implicit commit before DDL](/dbms-v2/tables/transaction/transaction/#ddl90) |

## Before running SQL {#before-running-sql}

- **Requests** {{< dbms_version_status "changed" "v9.0.0" >}} Send one SQL statement per SDK execution request. Have the script runner read one statement at a time.
- **Combining results** Use [UNION ALL](/dbms-v2/sql/syntax/set-operator-syntax/) to concatenate result sets. You can also use `UNION` within a recursive definition.
- **Continuous ingestion** [Append](/dbms-v2/connect/data-input-load-export/) is an SDK API for ingestion. For individual rows, see [INSERT](/dbms-v2/sql/syntax/dml-syntax/).
- **Text search** [SEARCH, ESEARCH, and REGEXP](/dbms-v2/sql/syntax/search-esearch-regexp-syntax/) on LOG tables and [vector and keyword searches](/dbms-v2/sql/syntax/search-syntax/) on TRANSACTION tables use different targets and indexes.
- **TAG** Start with BASETIME, METADATA, [SERIES BY](/dbms-v2/sql/syntax/series-syntax/), and [ROLLUP](/dbms-v2/sql/syntax/rollup-syntax/).
