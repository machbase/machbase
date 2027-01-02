---
type: dbms
title: What’s new
weight: 20
toc: true
description: Explore what you can do in Machbase V9. If you are migrating an existing system, start with physical data compatibility and changes to SQL behavior.
nextstep: whats-new/upgrade
---

{{< dbms_since "v9.0.0" >}}

**Machbase 9.0** lets you use table data, external files and maintenance documents in one
investigation. For an equipment alarm, you can narrow the sensor readings by time, search for
related maintenance records and export the findings.

When upgrading, check the edition, storage format, SQL behavior and driver compatibility for the
features you use. Version labels identify when each feature became available.

## Start with your current task {#start-with-your-current-task}

{{< dbms-cards >}}
whats-new/upgrade|Migrate from 8.7 to 9.0|Check file compatibility, update applications, and compare data.
ingestion/validate-load|Find and retry rejected rows|Check the file, load valid rows, and correct rejected ones.
cookbook/building|Link equipment hierarchies to sensors|Calculate consumption per building without double counting.
query/joins|Compare records with different timestamps|Distinguish prior readings, estimates, changes, and interval statistics.
stage|File sharing and management · STAGE|Share storage and browse, copy, move or delete files and directories.
files|Direct file queries and exports · DFQ/DFE|Query files with READ and save the results with COPY TO FILE.
ai-search|Search technical documents|Find maintenance evidence with keywords, vectors, and relationships.
{{< /dbms-cards >}}

## SQL and data types {#sql-and-data-types}

| Task | Feature to use in 9.0 | Check first |
|---|---|---|
| Distinguish long topic names with shared device prefixes | [Partition by TEXT](/dbms/sql/syntax/window-function-over-syntax/#text-partition) | Keep the full name and sort by time and sequence number. |
| Change since each sensor’s last reading | [Arithmetic on window results](/dbms/cookbook/temperature-delta/) | When the SELECT list and WHERE are evaluated |
| Refer to several earlier tables in one join condition | [Multiple INNER JOINs](/dbms/sql/syntax/select-syntax/#multi-inner-join) | An ON clause cannot refer to a later input. |
| Distinguish a date, a local schedule, and an instant | [DATE](/dbms/sql/types/date/) · [TIME](/dbms/sql/types/time/) · [Local time](/dbms/sql/types/local-timestamp/) | Differences from DATETIME and the existing standalone TIMESTAMP type |
| Resolve ambiguity in the order of readings | [ERR-02391 and TIE](/dbms/troubleshooting/tie-conflict/) | A secondary key to break ties |
| Join TAG or LOG after traversing a hierarchy | [Recursive CTEs](/dbms/sql/syntax/cte-syntax/) | Input restrictions on the anchor and recursive terms |
| Store waveforms of different lengths in the same table | [Numeric arrays](/dbms/sql/types/array/) | Declared bound, actual length, and NULL elements |

## Query, load, and export files {#query-load-and-export-files}

- **Share file locations.** Register a [stage](/dbms/stage/) and grant users read or write access. Refer to files by owner and name, as in `@SYS.PLC_DATA/part-01.csv`.
- [ALTER STAGE](/dbms/sql/syntax/stage-syntax/#file-actions) copies, moves and deletes files and directories and creates folders. Try the [backup tutorial](/dbms/stage/backup/).
- Regular accounts can use [personal storage `@~`](/dbms/stage/first/) and [Internal stages](/dbms/stage/internal/). Stages and grants are instance-wide. [Listing and restore changes](/dbms/reference/support-scope-constraints/compatibility-version/#stage-global)
- [Transfer local files with PUT and GET](/dbms/stage/transfer/) · [Native SDK transfers](/dbms/connect/stage-transfer/)
- [Chapter 16 · Backup and restore](/dbms/backup/) · Even with one DB, omitting the name saves the entire instance. Specify the name as in `BACKUP DATABASE MACHBASEDB` for mounts and online restore. [Migrate older images](/dbms/backup/migration/)
- [Browse stage files](/dbms/stage/listing/) with SELECT, match file names and sum file sizes.
- **Query files.** Inspect the structure with [READ](/dbms/files/read/) before loading. You can read [multiple URIs](/dbms/files/read/multiple-files/) that use the same scheme together.
- **Read raw bytes.** Retrieve [MCAP images](/dbms/cookbook/mcap-image/) without converting them to strings.
- **Load data.** Check inputs to [COPY FROM FILE](/dbms/ingestion/copy/) and [INSERT SELECT](/dbms/ingestion/transform/) with `VALIDATE`.
- **Diagnose rejected rows.** Use [V$INSERT_RESULT and the error views](/dbms/reference/system-catalog/virtual-table-full/#insert-errors) to distinguish read errors from target constraint violations.
- **Export data.** Use [COPY TO FILE](/dbms/files/export/) to write readings and [arrays](/dbms/cookbook/array-export/) to files.

## Operations and development {#operations-and-development}

| What changed | Learn more |
|---|---|
| Commit before DDL and rollback scope | [Transactions](/dbms/tables/transaction/transaction/#ddl90) |
| License limits and blocked queries | [Express storage management](/dbms/operations/license/) |
| Server and client combinations | [Protocol and SDK compatibility](/dbms/reference/support-scope-constraints/compatibility-xma-protocol/) |
| Execution units and error positions | [One statement per request](/dbms/sql/syntax/#one-statement) · [SQLSTATE](/dbms/reference/sqlstate/) |
| Search and continuous ingestion | [Vector and document search](/dbms/ai-search/) · [Choose an SDK](/dbms/connect/) |

The time series extensions, file queries, and search exercises use 9.0 Standard. Before deploying, check [edition support](/dbms/reference/support-scope-constraints/edition/) and [changes by release](/dbms/release-notes/).
