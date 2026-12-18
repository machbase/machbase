---
type: dbms-v2
title: Core concepts
weight: 30
toc: true
original: /dbms/core-concepts/
description: Decide what one row represents, where its timestamp comes from, and how long to keep the source data.
nextstep: schema-design
---

{{< dbms_since >}} The basics of tables and time models also apply to 8.5 deployments.

## Start with a single motor reading {#start-with-a-single-motor-reading}

Suppose a row reads `motor-A, 2026-01-01 10:00:10, 35`. Before comparing it with another record, you need to know whether 35 is a temperature in degrees Celsius and whether the time indicates measurement or transmission.

{{< v2-figure "model" >}}

| Question to answer | Example | Read next |
|---|---|---|
| What does one row tell you? | One motor’s temperature at a specific time | [Rows and time models](/dbms-v2/concepts/concepts/) |
| Keep history or overwrite the current state? | Temperature history and last connection status | [Choose a table type](/dbms-v2/tables/) |
| How do you handle late readings? | A 09:59 reading arrives at 10:01 | [Ingestion and query visibility](/dbms-v2/architecture/visibility/) |
| What do you need to see every day? | Hourly averages, instantaneous peaks, or changes in a chart | [Aggregation and downsampling](/dbms-v2/concepts/features-concepts/) |
| Will you need to recover the original data? | Investigating an alarm more than 30 days later | [Retention](/dbms-v2/operations/admin/policy-data-retention/) and [backups](/dbms-v2/operations/admin/backup-restore-mount/) |
| Where will the system run? | One on-site server or several central nodes | [Choose an edition](/dbms-v2/concepts/concepts-edition/) |

Once you have chosen timestamps and identifiers, [design the schema](/dbms-v2/schema-design/) and select columns. See [Architecture](/dbms-v2/architecture/) for disk storage, indexing, and query execution.

{{< dbms_since "v9.0.0" >}} Standard Edition on Linux, macOS, and Windows supports
[file export](/dbms-v2/files/export/) for archiving results. Before running [`COPY TO FILE`](/dbms-v2/sql/syntax/copy-syntax/), check that the installation includes the required components, such as Arrow for Parquet, HDF5 libraries for HDF5, and libcurl for remote storage.
