---
type: dbms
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

For example, if you select `BY NAME`, omit the explicit list of target columns. [Mapping by column order and name](/dbms/sql/syntax/validate/#mapping) shows how to validate the same file both ways.

## Browse by statement {#browse-by-statement}

### Queries {#queries}

[SELECT](/dbms/sql/syntax/select-syntax/#rail-select) · [CASE](/dbms/sql/syntax/select-syntax/#rail-case) · [EXPLAIN](/dbms/operations/tuning/performance-query-tuning/#rail-explain) · [LIMIT](/dbms/sql/syntax/select-syntax/#rail-limit) · [OFFSET / FETCH](/dbms/sql/syntax/select-syntax/#rail-offset) · [WITH / WITH RECURSIVE](/dbms/sql/syntax/cte-syntax/#rail-with) · [CTE definition](/dbms/sql/syntax/cte-syntax/#rail-cte) · [UNION ALL](/dbms/sql/syntax/set-operator-syntax/#rail-union-all) · [PIVOT](/dbms/sql/syntax/pivot-syntax/#rail-pivot) · [SERIES BY](/dbms/sql/syntax/series-syntax/#rail-series)

### Tables and indexes {#tables-and-indexes}

[CREATE TABLE](/dbms/sql/syntax/ddl-syntax/#rail-create-table) · [ALTER TABLE · ADD COLUMN](/dbms/sql/syntax/ddl-syntax/#rail-alter-add) · [ALTER TABLE · DROP COLUMN](/dbms/sql/syntax/ddl-syntax/#rail-alter-drop) · [ALTER TABLE · RENAME](/dbms/sql/syntax/ddl-syntax/#rail-rename) · [DROP TABLE](/dbms/sql/syntax/ddl-syntax/#rail-drop-table) · [TRUNCATE TABLE](/dbms/sql/syntax/ddl-syntax/#rail-truncate) · [CREATE VIEW](/dbms/sql/syntax/view-syntax/#rail-view) · [CREATE INDEX](/dbms/sql/syntax/index-syntax/#rail-create-index) · [DROP INDEX](/dbms/sql/syntax/index-syntax/#rail-drop-index)

### Inserts and changes {#inserts-and-changes}

[INSERT INTO … VALUES](/dbms/sql/syntax/dml-syntax/#rail-insert) · [INSERT SELECT](/dbms/sql/syntax/dml-syntax/#rail-insert-select) · [UPDATE](/dbms/sql/syntax/dml-syntax/#rail-update) · [DELETE](/dbms/sql/syntax/dml-syntax/#rail-delete) · [READ](/dbms/sql/syntax/read-syntax/#rail-read) · [LOAD DATA INFILE](/dbms/sql/syntax/load-data-infile-syntax/#rail-load) · [COPY FROM FILE](/dbms/sql/syntax/copy-syntax/#rail-copy-from-file) · [COPY TO FILE](/dbms/sql/syntax/copy-syntax/#rail-copy-to-file) · [VALIDATE COPY](/dbms/sql/syntax/validate/#rail-validate-copy) · [VALIDATE INSERT](/dbms/sql/syntax/validate/#rail-validate-select)

### Time axes and joins {#time-axes-and-joins}

[TIMESTAMP and the time axis](/dbms/sql/syntax/time-series-join-syntax/#rail-timestamp) · [ASOF JOIN](/dbms/sql/syntax/time-series-join-syntax/#rail-asof) · [LT JOIN](/dbms/sql/syntax/time-series-join-syntax/#rail-lt) · [NEAREST JOIN](/dbms/sql/syntax/time-series-join-syntax/#rail-nearest) · [WINDOW JOIN](/dbms/sql/syntax/time-series-join-syntax/#rail-window) · [HORIZON JOIN](/dbms/sql/syntax/time-series-join-syntax/#rail-horizon) · [SPLICE JOIN](/dbms/sql/syntax/time-series-join-syntax/#rail-splice) · [INTERPOLATE JOIN](/dbms/sql/syntax/time-series-join-syntax/#rail-interpolate) · [Resolve ties with TIE](/dbms/sql/syntax/time-series-join-syntax/#rail-tie) · [LATEST ON](/dbms/sql/syntax/latest-on-syntax/#rail-latest)

### Analysis and search {#analysis-and-search}

[SAMPLE BY](/dbms/sql/syntax/sample-fill-syntax/#rail-sample) · [SUBSAMPLE](/dbms/sql/syntax/subsample-syntax/#rail-subsample) · [OVER](/dbms/sql/syntax/window-function-over-syntax/#rail-over) · [ROWS BETWEEN](/dbms/sql/syntax/window-function-over-syntax/#rail-rows) · [WITH SOURCE](/dbms/sql/syntax/source-provenance-syntax/#rail-source) · [WITH PROVENANCE](/dbms/sql/syntax/source-provenance-syntax/#rail-provenance) · [Search functions](/dbms/sql/syntax/search-syntax/#rail-search) · [INDEX](/dbms/sql/syntax/select-hint-syntax/#rail-hint-index) · [SAMPLING](/dbms/sql/syntax/select-hint-syntax/#rail-hint-sampling)

### Administration and privileges {#administration-and-privileges}

**STAGE** · [CREATE](/dbms/sql/syntax/stage-syntax/#rail-create-stage) · [SHOW](/dbms/sql/syntax/stage-syntax/#rail-show-stages) · [DESC](/dbms/sql/syntax/stage-syntax/#rail-desc-stage) · [SELECT](/dbms/sql/syntax/stage-syntax/#directory-select) · [GRANT](/dbms/sql/syntax/stage-syntax/#rail-grant-stage) · [REVOKE](/dbms/sql/syntax/stage-syntax/#rail-revoke-stage) · [ALTER](/dbms/sql/syntax/stage-syntax/#rail-alter-stage) · [DROP](/dbms/sql/syntax/stage-syntax/#rail-drop-stage)

[Transaction control](/dbms/tables/transaction/transaction/#rail-transaction) · [ALTER SESSION SET](/dbms/sql/syntax/system-session-alter-syntax/#rail-session) · [ALTER SYSTEM SET](/dbms/sql/syntax/system-session-alter-syntax/#rail-system) · [EXEC](/dbms/sql/syntax/execute-procedure-syntax/#rail-execute) · [CREATE USER](/dbms/sql/syntax/user-auth-syntax/#rail-create-user) · [GRANT](/dbms/sql/syntax/user-auth-syntax/#rail-grant) · [REVOKE](/dbms/sql/syntax/user-auth-syntax/#rail-revoke) · [CREATE DATABASE](/dbms/sql/syntax/database-syntax/#rail-database) · [BACKUP DATABASE](/dbms/sql/syntax/backup-restore-mount-syntax/#rail-backup) · [BACKUP DATABASE AFTER](/dbms/sql/syntax/backup-restore-mount-syntax/#rail-incremental) · [MOUNT DATABASE](/dbms/sql/syntax/backup-restore-mount-syntax/#rail-mount) · [UMOUNT DATABASE](/dbms/sql/syntax/backup-restore-mount-syntax/#rail-umount) · [RESTORE DATABASE](/dbms/sql/syntax/backup-restore-mount-syntax/#rail-restore) · [CREATE ROLLUP](/dbms/sql/syntax/rollup-syntax/#rail-rollup) · [CREATE ROLLUP for a custom query](/dbms/sql/syntax/rollup-syntax/#rail-custom-rollup) · [CREATE RETENTION](/dbms/sql/syntax/retention-syntax/#rail-retention) · [TIMESTAMP WITHOUT TIME ZONE](/dbms/sql/types/local-timestamp/#rail-local-time)

## Conditions outside the diagram {#conditions-outside-the-diagram}

Check the supported version, edition, privileges, and actual column types. For instance, [Recursive CTEs](/dbms/sql/syntax/cte-syntax/) lists the table types permitted in the anchor and recursive terms of `WITH RECURSIVE`. `EXPLAIN FULL` actually runs the statement, so avoid it for syntax checks alone.

## 9.0 Standard · BACKUP {#unified-backup}

[BACKUP TABLE](/dbms/sql/syntax/backup-restore-mount-syntax/#rail-backup-table) · [SHOW BACKUP](/dbms/sql/syntax/backup-restore-mount-syntax/#show-backup) · [VERIFY / DROP / RECLAIM](/dbms/sql/syntax/backup-restore-mount-syntax/#manage-backup) · [MOUNT TABLE](/dbms/sql/syntax/backup-restore-mount-syntax/#mount-table) · [BACKUP POLICY](/dbms/sql/syntax/backup-restore-mount-syntax/#policy)

[First backup](/dbms/backup/first/) · [Scope selection](/dbms/backup/scope/) · [Schedules](/dbms/backup/policy/)
