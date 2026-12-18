---
type: dbms-v2
title: What’s new
weight: 20
toc: true
description: Explore what you can do in Machbase V9. If you are migrating an existing system, start with physical data compatibility and changes to SQL behavior.
nextstep: whats-new/upgrade
---

{{< dbms_since "v9.0.0" >}}

## Start with your current task {#start-with-your-current-task}

{{< v2-cards >}}
whats-new/upgrade|Migrate from 8.7 to 9.0|Check file compatibility, update applications, and compare data.
ingestion/validate-load|Find and retry rejected rows|Check the file, load valid rows, and correct rejected ones.
cookbook/building|Link equipment hierarchies to sensors|Calculate consumption per building without double counting.
query/joins|Compare records with different timestamps|Distinguish prior readings, estimates, changes, and interval statistics.
files|Analyze industrial files|Query remote files and exchange arrays and images.
ai-search|Search technical documents|Find maintenance evidence with keywords, vectors, and relationships.
{{< /v2-cards >}}

## SQL and data types {#sql-and-data-types}

| Task | Feature to use in 9.0 | Check first |
|---|---|---|
| Distinguish long topic names with shared device prefixes | [Partition by TEXT](/dbms-v2/sql/syntax/window-function-over-syntax/#text-partition) | Keep the full name and sort by time and sequence number. |
| Change since each sensor’s last reading | [Arithmetic on window results](/dbms-v2/cookbook/temperature-delta/) | When the SELECT list and WHERE are evaluated |
| Refer to several earlier tables in one join condition | [Multiple INNER JOINs](/dbms-v2/sql/syntax/select-syntax/#multi-inner-join) | An ON clause cannot refer to a later input. |
| Distinguish a date, a local schedule, and an instant | [DATE](/dbms-v2/sql/types/date/) · [TIME](/dbms-v2/sql/types/time/) · [Local time](/dbms-v2/sql/types/local-timestamp/) | Differences from DATETIME and the existing standalone TIMESTAMP type |
| Resolve ambiguity in the order of readings | [ERR-02391 and TIE](/dbms-v2/troubleshooting/tie-conflict/) | A secondary key to break ties |
| Join TAG or LOG after traversing a hierarchy | [Recursive CTEs](/dbms-v2/sql/syntax/cte-syntax/) | Input restrictions on the anchor and recursive terms |
| Store waveforms of different lengths in the same table | [Numeric arrays](/dbms-v2/sql/types/array/) | Declared bound, actual length, and NULL elements |

## Query, load, and export files {#query-load-and-export-files}

- **Query files.** Inspect the structure with [READ](/dbms-v2/files/read/) before loading. You can read [multiple URIs](/dbms-v2/files/read/multiple-files/) that use the same scheme together.
- **Read raw bytes.** Retrieve [MCAP images](/dbms-v2/cookbook/mcap-image/) without converting them to strings.
- **Load data.** Check inputs to [COPY FROM FILE](/dbms-v2/ingestion/copy/) and [INSERT SELECT](/dbms-v2/ingestion/transform/) with `VALIDATE`.
- **Diagnose rejected rows.** Use [V$INSERT_RESULT and the error views](/dbms-v2/reference/system-catalog/virtual-table-full/#insert-errors) to distinguish read errors from target constraint violations.
- **Export data.** Use [COPY TO FILE](/dbms-v2/files/export/) to write readings and [arrays](/dbms-v2/cookbook/array-export/) to files.

## Operations and development {#operations-and-development}

| What changed | Learn more |
|---|---|
| Commit before DDL and rollback scope | [Transactions](/dbms-v2/tables/transaction/transaction/#ddl90) |
| License limits and blocked queries | [Express storage management](/dbms-v2/operations/license/) |
| Server and client combinations | [Protocol and SDK compatibility](/dbms-v2/reference/support-scope-constraints/compatibility-xma-protocol/) |
| Execution units and error positions | [One statement per request](/dbms-v2/sql/syntax/#one-statement) · [SQLSTATE](/dbms-v2/reference/sqlstate/) |
| Search and continuous ingestion | [Vector and document search](/dbms-v2/ai-search/) · [Choose an SDK](/dbms-v2/connect/) |

The time series extensions, file queries, and search exercises use 9.0 Standard. Before deploying, check [edition support](/dbms-v2/reference/support-scope-constraints/edition/) and [changes by release](/dbms-v2/release-notes/).
