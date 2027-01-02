---
type: dbms
title: "Machbase DBMS 9.0 · High-Performance Real-Time Database Technical Guide"
weight: 30
toc: false
outputs:
- html
- rss
- markdown
- dbmssearch
description: "Learn the SQL for time series, events, transactions, files and vectors. Design, install, operate and recover a standalone server."
aliases:
  - /dbms-9.0/
---

{{< dbms-start >}}

## Start with a task {#start-with-a-task-on-the-factory-floor}

To investigate a motor shutdown, start with the stop time and find the temperature and vibration
just before it. Follow that workflow from table design through ingestion and queries, or go
straight to an operational task below.

{{< dbms-path "From reading to diagnosis" "Measure" "Store a row" "Query a time range" "Investigate an alarm" >}}

{{< dbms-cards >}}
getting-started|Install and query|Set up a standalone server, connect and read a row.
schema-design|Model your data|Choose keys and timestamps for trades, logs and meter readings.
sql|SQL reference|Find types, syntax diagrams and examples for each function.
ingestion|Ingest and verify|Choose between INSERT, Append and bulk file loading.
query|Analyze time series|Compare the previous, nearest and interpolated values.
operations|Operate and recover|Configure, monitor, back up and restore a server.
{{< /dbms-cards >}}

## SQL exercises by use case {#sectors}

Choose a question below. Each exercise includes the SQL to create tables, load data, analyze it and
verify the result.

{{< sector-cards >}}

[All exercise files](/assets/examples/all.zip) · [Use the same data in Neo dashboards](/neo/cookbook/)

Choose an [installation](/dbms/operations/install/) and [run your first SQL](/dbms/getting-started/quick-start/).
The [eight pump readings](/dbms/getting-started/pump/) work with the DBMS alone.
To plot the same data, follow the [Neo dashboard guide](/neo/getting-started/first-dashboard/).

[File sharing and management · STAGE](/dbms/stage/) · [Direct file queries and exports · DFQ/DFE](/dbms/files/) · [Search maintenance records and asset relationships](/dbms/ai-search/) · [Backup and recovery](/dbms/backup/)

## What happened when the motor stopped? {#what-happened-when-the-motor-stopped}

At 10 a.m., an alarm reports a motor stop on the production line. The maintenance engineer needs the last temperature reading, the vibration waveform, the most recent repair, and the inspection procedure for that model. An edge server on the shop floor lets the engineer review these records together, close to the equipment.

{{< dbms-path "Investigate the stop" "[Alarm time](/dbms/tables/log/)" "[Last temperature](/dbms/cookbook/before-stop/)" "[Vibration waveform](/dbms/cookbook/array-export/)" "[Work history](/dbms/tables/transaction/)" "[Inspection guide](/dbms/cookbook/manual-search/)" >}}

[Investigate the PRESS-07 stop](/dbms/getting-started/press-incident/) ·
[Why process data at the edge?](/dbms/getting-started/edge-platform/) · [32 SQL recipes](/dbms/cookbook/)

## Operations and troubleshooting {#operations-and-troubleshooting}

{{< dbms-cards >}}
operations|Run the service|Check your deployment, monitor the server, manage access, and restore backups.
troubleshooting|Diagnose a problem|Investigate connection failures, missing rows, timing differences, and error codes.
reference|System reference|Look up settings, virtual tables, tools, and feature availability.
{{< /dbms-cards >}}

## Using an earlier release? {#using-an-earlier-release}

This guide covers **8.5, 8.7, and 9.0**. A version badge marks the first release that supports a feature. Features available before 8.5 carry the 8.5.0 badge, the earliest version covered here. Check availability for your edition as well.

| Feature in use | Support and migration |
|---|---|
| DB HTTP/REST, WebAdmin, STREAM, Result Cache, MachCLI | {{< dbms_version_status "unsupported" "v8.7.0" >}} [Migration options by feature](/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870) |
| Collector and legacy storage settings | {{< dbms_version_status "unsupported" "v9.0.0" >}} [Migrate data collection and settings](/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-900) |

[Version badges](/dbms/release-notes/) · [Upgrade checklist](/dbms/whats-new/upgrade/) · [Compare editions](/dbms/reference/support-scope-constraints/edition/) · [Manual map](/dbms/reference/manual-map/)
