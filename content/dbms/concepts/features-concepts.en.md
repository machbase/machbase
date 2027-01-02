---
type: dbms
title: Raw data, aggregates, and samples
weight: 20
toc: true
description: Use different tools to calculate report averages, preserve waveform shape, and control the cost of long-term storage.
aliases:
  - /dbms/core-concepts/features-concepts/
  - /dbms/core-concepts/terminology-distinction/
  - /dbms-9.0/core-concepts/features-concepts/
  - /dbms-9.0/core-concepts/terminology-distinction/
---

[First backup](/dbms/backup/first/) · [Scope selection](/dbms/backup/scope/) · [Schedules](/dbms/backup/policy/)

{{< dbms_since >}}

## What does a result row represent? {#what-does-a-result-row-represent}

| Question | Method | Information retained |
|---|---|---|
| What is the mean temperature per minute? | [SAMPLE BY](/dbms/query/sample/) · 9.0 Standard | A newly calculated value for the interval |
| How can I rerun the same report? | [ROLLUP](/dbms/tables/rollup/) | Stored interval statistics |
| How can I chart just some of the original data? | [SUBSAMPLE](/dbms/query/subsample/) · 9.0 Standard | Times and values selected from the input rows |
| How do I deliver data to another system? | [COPY TO FILE](/dbms/files/export/) · 9.0 Standard | Rows and columns selected by the query |
| How do I return to the state before an incident? | [BACKUP and RESTORE](/dbms/operations/admin/backup-restore-mount/) | A backup image for recovery |

{{< dbms-figure "rollup" >}}

## The Role of ROLLUP Statistics {#the-role-of-rollup-statistics}

Repeatedly aggregating long TAG histories from raw rows becomes more expensive as the query range grows. ROLLUP aggregates specified numeric columns and other supported values from time-axis TAG data into intervals for recurring queries. Its definition determines the columns and aggregation methods.

Default ROLLUP creates second (SEC), minute (MIN), and hour (HOUR) levels. Specify `WITH ROLLUP` when creating a table, or use ordinary `CREATE ROLLUP` to select intervals and conditions. Manage these objects through the public ROLLUP SQL rather than depending on generated object names or internal storage structures.

### Selection Criteria {#selection-criteria}

| Query pattern | Starting point |
| --- | --- |
| Repeated minute or hourly statistics over long periods | Consider default ROLLUP |
| Explicit aggregation intervals or filter conditions | Consider ordinary ROLLUP with the required interval and conditions |
| Store the results of your own aggregate SELECT in a separate TAG table | Consider Custom ROLLUP in Standard Edition |
| First or last values are needed | Consider extended ROLLUP |
| Most queries read raw values, or aggregates are rarely queried | Start without ROLLUP and measure execution time |

ROLLUP is not a retention policy that replaces raw data. Design raw-data retention separately using Retention Policy, and check whether the relevant ROLLUP range must be rebuilt after correcting TAG data.

### Interpreting Aggregates {#interpreting-aggregates}

Aggregation reduces detail. If you keep only a one-minute mean, you cannot recover a brief outlier or the order of the readings within that minute. Keeping minimum and maximum values records the range but still loses detail from the original data.

The average of interval means can differ from the overall mean. If two readings average 10 and eight average 20, the overall mean is `(2 × 10 + 8 × 20) / 10 = 18`. Averaging 10 and 20 would give 15. When aggregating again, use statistics such as the sum and valid count together, and choose a query function supported by ROLLUP.

ROLLUP processing takes place separately from raw-data ingestion, so the newest raw rows and their aggregates may become available at different times. For late arrivals or corrected values, check the raw range, aggregation progress, and whether rebuilding is necessary.

See [TAG ROLLUP](/dbms/tables/rollup/) for detailed creation syntax, query functions, and rebuilding procedures.

<a id="reduce-rollup-sample-subsample"></a>

## Three Ways to Reduce Data {#three-ways-to-reduce-data}

When there are too many rows to query, there are three ways to reduce them. Their names are similar, but they differ in **when they compute** and in **whether they keep the source values**.

| Method | When it computes | Result values | Main use |
|---|---|---|---|
| ROLLUP | Computed and stored **in advance**, separately from the input | New values made by bucket aggregation | Recurring queries of minute and hour statistics over long periods |
| SAMPLE BY | Computed **at query time** | New values made by bucket aggregation | When you need statistics on a regular time grid |
| SUBSAMPLE | Computed **at query time** | Rows selected from the input | When you need to reduce the number of rows sent to a chart |

A TAG ROLLUP stores interval statistics in advance so that recurring reports can avoid aggregating all the raw data each time. Ingestion and aggregation run separately. Check whether the statistics include recent readings. See the [power example](/dbms/cookbook/energy-rollup/) for a query that explicitly uses `rollup()`.

[SAMPLE BY](/dbms/query/sample/) computes new values, such as the average per interval. [SUBSAMPLE](/dbms/query/subsample/) chooses which input rows to keep on a chart. It retains actual measurements when applied to raw readings, and minute averages when applied to a series of minute averages. If you need the timestamp and value of a peak, start with the raw measurements and check [the row containing the maximum](/dbms/sql/functions/arg-max/).

Empty buckets differ too. With SAMPLE BY, a bucket where measurement stopped drops out of the result as a whole row, so specify `FILL` to make the gaps visible. SUBSAMPLE chooses from the observations that exist and so does not invent buckets that are absent.

SAMPLE BY and SUBSAMPLE are Standard Edition features. For the syntax and the criteria for choosing an algorithm, see [Time-Series Analysis SQL](/dbms/query/).

<a id="role-retention-policy"></a>
<a id="retention-vs-delete-truncate"></a>

## The Role of Retention Policy {#the-role-of-retention-policy}

Retention Policy periodically removes LOG or TAG data past its retention period. It manages storage for continuously growing tables without requiring operators to repeat deletion commands manually.

| Requirement | Starting point |
| --- | --- |
| Continuously remove data older than a defined period | Retention Policy |
| Immediately remove a specific range of incorrect input | `DELETE`, within the table type's supported conditions |
| Empty all data from a supported table | `TRUNCATE TABLE` |

Attaching a retention policy does not mean all old data disappears immediately. Check the execution interval, supported table types, and actual deletion state. Manage the lifecycle of LOOKUP, VOLATILE, and TRANSACTION data using the explicit DML supported by those tables.

Retention and ingestion volume together determine storage needs. Multiplying rows per second by the retention period in seconds estimates the raw row count, but actual disk use also depends on data types, compression, indexes, replication, and backups. Before deleting raw data, check aggregate coverage and retention, and the detail needed for auditing or reanalysis. Creating ROLLUP does not automatically change raw-data retention.

See [Data Retention Policy](/dbms/operations/admin/policy-data-retention/) for creation, attachment, detachment, and operational checks.

<a id="concepts-backup-restore-mount"></a>
<a id="backup-vs-restore-mount"></a>

<a id="backup-restore-and-mount-ref"></a>

## Backup, Restore, and Mount {#backup-restore-and-mount}

These operations all involve backup data but produce different results.

| Feature | Purpose | Production server | Result |
| --- | --- | --- | --- |
| Backup | Create a copy for recovery | Can run while the server is running | A backup in a separate location |
| Instance Restore | Recover an instance from a backup | Requires an offline procedure | The production database is recovered |
| Mount | Inspect a backup read-only | Can run while the server is running | The backup is queryable under a separate name |

Separately, `RESTORE DATABASE` SQL restores a logical database on a running server. Distinguish its target and procedure from offline instance restoration.

A successful Backup does not by itself validate the recovery procedure. On a supporting Edition, inspect the contents with Mount or test Restore in an isolated environment. Also manage backup-path permissions and retention. Mount does not restore data into the production database, and mounted data cannot be written. Restore and Mount are Standard Edition features; in Cluster, follow that Edition's backup and failure-recovery procedures.

Define a recovery point objective (RPO), the acceptable window of data loss, and a recovery time objective (RTO), the time allowed to restore service. RPO guides review of backup and replication intervals; RTO guides review of the data to recover and the measured restoration time. An Edition or backup schedule alone does not guarantee either objective. An incorrect deletion can also reach replicas, so distinguish replication from backups.

See [Backup, Restore, and Mount](/dbms/operations/admin/backup-restore-mount/) for commands, permissions, Edition support, and recovery sequences. If you operate several logical databases, also see [Multi-Database Operations](/dbms/operations/admin/multi-database/).

<a id="machloader-vs-csvimport-csvexport-tagmetaimport"></a>
<a id="load-data-infile-vs-machloader"></a>

## Comparing Input Paths {#comparing-input-paths}

Consider `INSERT` for small SQL exercises, a supported SDK's Append API for continuous application ingestion, and tools such as `machloader` for file loading. Supported tables, input formats, and failure checks differ by tool, so similar names do not make them interchangeable.

{{< dbms_since "v9.0.0" >}} First decide whether you need to load the file at all. For a one-off check of a CSV, JSON, Parquet, or HDF5 file on the server,
or for occasional analysis, query it directly with `READ()`. Load the data when repeated queries and indexing justify it. Direct file queries are a Standard Edition feature. See [DFQ (Direct File Query)](/dbms/files/read/).

For selection criteria covering SQL, SDKs, and file-loading tools, see [Data Input and Export](/dbms/connect/data-input-load-export/#machloader-vs-csvimport-csvexport-tagmetaimport).
