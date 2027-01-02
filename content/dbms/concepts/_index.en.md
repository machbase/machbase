---
type: dbms
title: Core concepts
weight: 30
toc: true
description: Decide what one row represents, where its timestamp comes from, and how long to keep the source data.
nextstep: schema-design
aliases:
  - /dbms/core-concepts/
  - /dbms-9.0/core-concepts/
---

A **time series** records observations of the same subject together with their times. A single
temperature of 35°C describes one moment. Ordering readings from the same motor by time shows
when it began to heat up and how fast.

The question determines what else to store. An equipment ID separates motors, and a timestamp
ties a reading to alarms and work records.

{{< dbms_since >}} The basics of tables and time models also apply to 8.5 deployments.

## Start with a single motor reading {#start-with-a-single-motor-reading}

Suppose a row reads `motor-A, 2026-01-01 10:00:10, 35`. Before comparing it with another record, you need to know whether 35 is a temperature in degrees Celsius and whether the time indicates measurement or transmission.

{{< dbms-figure "model" >}}

| Question to answer | Example | Read next |
|---|---|---|
| What does one row tell you? | One motor’s temperature at a specific time | [Rows and time models](/dbms/concepts/concepts/) |
| Keep history or overwrite the current state? | Temperature history and last connection status | [Choose a table type](/dbms/tables/) |
| How do you handle late readings? | A 09:59 reading arrives at 10:01 | [Ingestion and query visibility](/dbms/architecture/visibility/) |
| What do you need to see every day? | Hourly averages, instantaneous peaks, or changes in a chart | [Aggregation and downsampling](/dbms/concepts/features-concepts/) |
| Will you need to recover the original data? | Investigating an alarm more than 30 days later | [Retention](/dbms/operations/admin/policy-data-retention/) and [backups](/dbms/operations/admin/backup-restore-mount/) |
| Where will the system run? | One on-site server or several central nodes | [Choose an edition](/dbms/concepts/concepts-edition/) |

Once you have chosen timestamps and identifiers, [design the schema](/dbms/schema-design/) and select columns. See [Architecture](/dbms/architecture/) for disk storage, indexing, and query execution.

<a id="dfe--copy"></a>

{{< dbms_since "v9.0.0" >}} Standard Edition on Linux, macOS, and Windows supports
[file export](/dbms/files/export/) for archiving results. Before running [`COPY TO FILE`](/dbms/sql/syntax/copy-syntax/), check that the installation includes the required components, such as Arrow for Parquet, HDF5 libraries for HDF5, and libcurl for remote storage.

## STAGE {#global-stage}

{{< dbms_since "v9.0.0" >}} Standard Edition

[Personal, Internal and External stages](/dbms/stage/) belong to the instance. Switching databases with USE preserves stage access. Check table privileges and direct DIRECTORY and ENDPOINT grants in the selected database.

## STAGE · PUT / GET {#stage-transfer}

{{< dbms_since "v9.0.0" >}} Standard Edition

`file://` refers to the **client** in [machsql PUT and GET](/dbms/reference/command-line-tools/machsql/#transfer-paths) and to the **server** in [ALTER STAGE … COPY FILE](/dbms/stage/file-actions/#paths).

[Transfer local files with PUT and GET](/dbms/stage/transfer/) · [Native SDK transfers](/dbms/connect/stage-transfer/)
