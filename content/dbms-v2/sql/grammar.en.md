---
type: dbms-v2
toc: true
title: Read SQL syntax diagrams
weight: 5
description: Follow the arrows to choose clauses and compare your choices with a working example. The diagram shows a typical path. Check the text for restrictions on combining options.
---

## Follow one statement through the diagram {#follow-one-statement-through-the-diagram}

For example, to check whether the file can be loaded before writing any data, start with `VALIDATE`. To load the data, bypass that word and start with `COPY`.

{{< sql_syntax name="copy-from-file" >}}

1. Move to the right from the starting point. A line that continues on the next row is part of the same statement.
2. Rounded green boxes contain keywords and symbols to type in your SQL. Rectangular boxes stand for table names, values, or other clauses. Blue boxes link to related pages.
3. At a fork, choose one path. A path that goes around every box marks an optional part of the statement.
4. A loop back means you can add more items of the same kind, separated by commas.
5. Select **Show text syntax** to check the order in text form. Square brackets mark optional parts, braces mark repetitions, and a vertical bar separates alternatives. Quoted grammar symbols represent literal tokens. Use single quotes for SQL strings.

For example, if you select `BY NAME`, omit the explicit list of target columns. [Mapping by column order and name](/dbms-v2/sql/syntax/validate/#mapping) shows how to validate the same file both ways.

## Browse by statement {#browse-by-statement}

### Queries {#queries}

[SELECT](/dbms-v2/sql/syntax/select-syntax/#rail-select) · [CASE](/dbms-v2/sql/syntax/select-syntax/#rail-case) · [EXPLAIN](/dbms-v2/operations/tuning/performance-query-tuning/#rail-explain) · [LIMIT](/dbms-v2/sql/syntax/select-syntax/#rail-limit) · [OFFSET / FETCH](/dbms-v2/sql/syntax/select-syntax/#rail-offset) · [WITH / WITH RECURSIVE](/dbms-v2/sql/syntax/cte-syntax/#rail-with) · [CTE definition](/dbms-v2/sql/syntax/cte-syntax/#rail-cte) · [UNION ALL](/dbms-v2/sql/syntax/set-operator-syntax/#rail-union-all) · [PIVOT](/dbms-v2/sql/syntax/pivot-syntax/#rail-pivot) · [SERIES BY](/dbms-v2/sql/syntax/series-syntax/#rail-series)

### Tables and indexes {#tables-and-indexes}

[CREATE TABLE](/dbms-v2/sql/syntax/ddl-syntax/#rail-create-table) · [ALTER TABLE · ADD COLUMN](/dbms-v2/sql/syntax/ddl-syntax/#rail-alter-add) · [ALTER TABLE · DROP COLUMN](/dbms-v2/sql/syntax/ddl-syntax/#rail-alter-drop) · [ALTER TABLE · RENAME](/dbms-v2/sql/syntax/ddl-syntax/#rail-rename) · [DROP TABLE](/dbms-v2/sql/syntax/ddl-syntax/#rail-drop-table) · [TRUNCATE TABLE](/dbms-v2/sql/syntax/ddl-syntax/#rail-truncate) · [CREATE VIEW](/dbms-v2/sql/syntax/view-syntax/#rail-view) · [CREATE INDEX](/dbms-v2/sql/syntax/index-syntax/#rail-create-index) · [DROP INDEX](/dbms-v2/sql/syntax/index-syntax/#rail-drop-index)

### Inserts and changes {#inserts-and-changes}

[INSERT INTO … VALUES](/dbms-v2/sql/syntax/dml-syntax/#rail-insert) · [INSERT SELECT](/dbms-v2/sql/syntax/dml-syntax/#rail-insert-select) · [UPDATE](/dbms-v2/sql/syntax/dml-syntax/#rail-update) · [DELETE](/dbms-v2/sql/syntax/dml-syntax/#rail-delete) · [READ](/dbms-v2/sql/syntax/read-syntax/#rail-read) · [LOAD DATA INFILE](/dbms-v2/sql/syntax/load-data-infile-syntax/#rail-load) · [COPY FROM FILE](/dbms-v2/sql/syntax/copy-syntax/#rail-copy-from-file) · [COPY TO FILE](/dbms-v2/sql/syntax/copy-syntax/#rail-copy-to-file) · [VALIDATE COPY](/dbms-v2/sql/syntax/validate/#rail-validate-copy) · [VALIDATE INSERT](/dbms-v2/sql/syntax/validate/#rail-validate-select)

### Time axes and joins {#time-axes-and-joins}

[TIMESTAMP and the time axis](/dbms-v2/sql/syntax/time-series-join-syntax/#rail-timestamp) · [ASOF JOIN](/dbms-v2/sql/syntax/time-series-join-syntax/#rail-asof) · [LT JOIN](/dbms-v2/sql/syntax/time-series-join-syntax/#rail-lt) · [NEAREST JOIN](/dbms-v2/sql/syntax/time-series-join-syntax/#rail-nearest) · [WINDOW JOIN](/dbms-v2/sql/syntax/time-series-join-syntax/#rail-window) · [HORIZON JOIN](/dbms-v2/sql/syntax/time-series-join-syntax/#rail-horizon) · [SPLICE JOIN](/dbms-v2/sql/syntax/time-series-join-syntax/#rail-splice) · [INTERPOLATE JOIN](/dbms-v2/sql/syntax/time-series-join-syntax/#rail-interpolate) · [Resolve ties with TIE](/dbms-v2/sql/syntax/time-series-join-syntax/#rail-tie) · [LATEST ON](/dbms-v2/sql/syntax/latest-on-syntax/#rail-latest)

### Analysis and search {#analysis-and-search}

[SAMPLE BY](/dbms-v2/sql/syntax/sample-fill-syntax/#rail-sample) · [SUBSAMPLE](/dbms-v2/sql/syntax/subsample-syntax/#rail-subsample) · [OVER](/dbms-v2/sql/syntax/window-function-over-syntax/#rail-over) · [ROWS BETWEEN](/dbms-v2/sql/syntax/window-function-over-syntax/#rail-rows) · [WITH SOURCE](/dbms-v2/sql/syntax/source-provenance-syntax/#rail-source) · [WITH PROVENANCE](/dbms-v2/sql/syntax/source-provenance-syntax/#rail-provenance) · [Search functions](/dbms-v2/sql/syntax/search-syntax/#rail-search) · [INDEX](/dbms-v2/sql/syntax/select-hint-syntax/#rail-hint-index) · [SAMPLING](/dbms-v2/sql/syntax/select-hint-syntax/#rail-hint-sampling)

### Administration and privileges {#administration-and-privileges}

[Transaction control](/dbms-v2/tables/transaction/transaction/#rail-transaction) · [ALTER SESSION SET](/dbms-v2/sql/syntax/system-session-alter-syntax/#rail-session) · [ALTER SYSTEM SET](/dbms-v2/sql/syntax/system-session-alter-syntax/#rail-system) · [EXEC](/dbms-v2/sql/syntax/execute-procedure-syntax/#rail-execute) · [CREATE USER](/dbms-v2/sql/syntax/user-auth-syntax/#rail-create-user) · [GRANT](/dbms-v2/sql/syntax/user-auth-syntax/#rail-grant) · [REVOKE](/dbms-v2/sql/syntax/user-auth-syntax/#rail-revoke) · [CREATE DATABASE](/dbms-v2/sql/syntax/database-syntax/#rail-database) · [BACKUP DATABASE](/dbms-v2/sql/syntax/backup-restore-mount-syntax/#rail-backup) · [BACKUP DATABASE AFTER](/dbms-v2/sql/syntax/backup-restore-mount-syntax/#rail-incremental) · [MOUNT DATABASE](/dbms-v2/sql/syntax/backup-restore-mount-syntax/#rail-mount) · [UMOUNT DATABASE](/dbms-v2/sql/syntax/backup-restore-mount-syntax/#rail-umount) · [RESTORE DATABASE](/dbms-v2/sql/syntax/backup-restore-mount-syntax/#rail-restore) · [CREATE ROLLUP](/dbms-v2/sql/syntax/rollup-syntax/#rail-rollup) · [CREATE ROLLUP for a custom query](/dbms-v2/sql/syntax/rollup-syntax/#rail-custom-rollup) · [CREATE RETENTION](/dbms-v2/sql/syntax/retention-syntax/#rail-retention) · [TIMESTAMP WITHOUT TIME ZONE](/dbms-v2/sql/types/local-timestamp/#rail-local-time)

## Conditions outside the diagram {#conditions-outside-the-diagram}

Check the supported version, edition, privileges, and actual column types. For instance, [Recursive CTEs](/dbms-v2/sql/syntax/cte-syntax/) lists the table types permitted in the anchor and recursive terms of `WITH RECURSIVE`. `EXPLAIN FULL` actually runs the statement, so avoid it for syntax checks alone.
