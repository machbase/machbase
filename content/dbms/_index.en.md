---
type: dbms
title: Machbase V9 · An industrial data platform at the edge
weight: 30
toc: false
outputs:
- html
- rss
- markdown
- dbmssearch
description: Machbase V9 brings sensor histories, stop alarms, work records, and maintenance documents together for analysis right next to your equipment.
aliases:
  - /dbms-9.0/
---

{{< dbms-start >}}

## Start with a task on the factory floor {#start-with-a-task-on-the-factory-floor}

{{< dbms-cards >}}
getting-started|Install and connect|Choose an installation method, connect, and read your first row.
schema-design|Choose a table type|Model sensor readings, alarms, parts lists, and work orders.
ingestion|Ingest data|Record continuous measurements or load a batch from a file.
files|Read files with SQL|Query CSV, Parquet, and MCAP directly and export to other formats.
query|Match events to readings|Compare the last reading before an event, the nearest reading, and an interpolated value.
ai-search|Find maintenance records|Trace equipment relationships with recursive SQL, keyword search, and vector search.
{{< /dbms-cards >}}

## What happened when the motor stopped? {#what-happened-when-the-motor-stopped}

At 10 a.m., an alarm reports a motor stop on the production line. The maintenance engineer needs the last temperature reading, the vibration waveform, the most recent repair, and the inspection procedure for that model. An edge server on the shop floor lets the engineer review these records together, close to the equipment.

{{< dbms-path "Investigate the stop" "[Alarm time](/dbms/tables/log/)" "[Last temperature](/dbms/cookbook/before-stop/)" "[Vibration waveform](/dbms/cookbook/array-export/)" "[Work history](/dbms/tables/transaction/)" "[Inspection guide](/dbms/cookbook/manual-search/)" >}}

[Investigate the PRESS-07 stop](/dbms/getting-started/press-incident/) · [Why process data at the edge?](/dbms/getting-started/edge-platform/) · [25 industrial data recipes](/dbms/cookbook/)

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
