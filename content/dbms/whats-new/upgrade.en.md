---
type: dbms
toc: true
title: Migrate from 8.7 to 9.0
weight: 10
description: First check whether the new engine can open the existing server’s files. If storage formats differ, export the data logically from the current installation.
---

> **Before adopting global stages**　Standard QP catalog format 4 cannot directly use earlier databases or backups. [Preserve originals and prepare a new database](/dbms/stage/restore/#format).

{{< dbms_version_status "changed" "v9.0.0" >}}

> 9.0 cannot directly start an 8.7 database or mount or restore its physical backups.
> Preserve the original installation and a recoverable backup. Migrate into a separate, new database.

{{< dbms-path "Migration steps" "Record current versions" "Export logically" "Load the new DB" "Verify application results" "Decide on cutover" >}}

If you are on 8.5, check [features removed in 8.7](/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870) and then [features removed in 9.0](/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-900). Some obsolete keys cause an error, while others are accepted and ignored. In 9.0, for example, `COLLECTOR_TIMEOUT_SEC` still appears in `V$PROPERTY` but its value has no effect.

## 1. Identify affected files and programs {#1-identify-affected-files-and-programs}

| Component | 8.7 | 9.0 | Check |
|---|---|---|---|
| Standard META | 17.0 | 19.0 | Prepare a new instance and storage. |
| Cluster META | 17.0 | 18.0 | Check the nodes and supported migration methods. |
| Native protocol | 4.0.4 | 4.0.5 | Check new types, arrays, NULLs, and binding. |

Compare both the major and minor META versions. The [physical compatibility table](/dbms/reference/support-scope-constraints/compatibility-version/#dbms-90-array-meta) also covers the 8.5 series. A driver’s ability to run existing SQL does not establish compatibility with the old files.

### Identify and migrate an earlier storage format {#storage-format}

If an older test installation contains `transaction.pg`, identify the version that created the database. It is not automatically converted to `transaction.store` in 9.0.

1. Export schema and data with the original version and keep the source intact.
2. Create a new database in a separate empty path and load the schema and data. Creation or offline restore can fail if an older store remains there.
3. Compare row counts, sample values, indexes and application query results before switching over.

Do not rename directories to convert the store or edit `STORE_VERSION` or `global/store_control`. Check mounts and permissions first if startup fails.

## 2. Review the application before switching {#2-review-the-application-before-switching}

| Existing code or practice | Change to make |
|---|---|
| Sending two SQL statements in one request | Send a request per statement. Error 2850 means neither statement ran. |
| Expecting ROLLBACK to undo both DML and DDL | [Separate work before and after DDL](/dbms/architecture/visibility/) and check the rows that remain. |
| Treating .1 fractional seconds as one millisecond | Compare [ISO parsing and explicit formats](/dbms/sql/functions/datetime/#iso90). Automatic detection interprets .1 as 100 ms. |
| Binding array length as a fixed size or INTEGER | Check the actual length. Read [ARRAY_LENGTH](/dbms/sql/functions/array-length/) as LONG. |
| Parsing only the error message in loggers and alarm applications | Compare both [error number and SQLSTATE](/dbms/reference/error-codes/#sqlstate). |
| Copying an old configuration file as is | Distinguish [removed and ignored settings](/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-900). |

## 3. Verify before cutover {#3-verify-before-cutover}

Export the data and schema using tools supported by the old installation. A pre-9.0 release may lack COPY. Follow the [export and load procedure](/dbms/operations/install/upgrade/#storage-format-migration), then compare these results in the new database.

- Row counts per table, first and last timestamps per device, NULL counts, and units
- Accounts and privileges, primary keys, indexes, aggregations, and retention policies
- Result types of the application’s first INSERT and last SELECT
- Error handling, recovery steps, rollback targets, and how to handle rows received since the switch

If any discrepancies remain, defer cutover. Follow the [post-migration checklist](/dbms/operations/install/upgrade/#upgrade-90-check).
