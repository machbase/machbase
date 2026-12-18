---
type: dbms-v2
title: Machbase V9 · An industrial data platform at the edge
weight: 0
toc: false
original: /dbms/
outputs:
- html
- markdown
- v2search
cascade:
  excludeSearch: true
  sitemap:
    disable: true
excludeSearch: true
description: Machbase V9 brings sensor histories, stop alarms, work records, and maintenance documents together for analysis right next to your equipment.
---

{{< v2-start >}}

## Start with a task on the factory floor {#start-with-a-task-on-the-factory-floor}

{{< v2-cards >}}
getting-started|Install and connect|Choose an installation method, connect, and read your first row.
schema-design|Choose a table type|Model sensor readings, alarms, parts lists, and work orders.
ingestion|Ingest data|Record continuous measurements or load a batch from a file.
files|Read files with SQL|Query CSV, Parquet, and MCAP directly and export to other formats.
query|Match events to readings|Compare the last reading before an event, the nearest reading, and an interpolated value.
ai-search|Find maintenance records|Trace equipment relationships with recursive SQL, keyword search, and vector search.
{{< /v2-cards >}}

## What happened when the motor stopped? {#what-happened-when-the-motor-stopped}

At 10 a.m., an alarm reports a motor stop on the production line. The maintenance engineer needs the last temperature reading, the vibration waveform, the most recent repair, and the inspection procedure for that model. An edge server on the shop floor lets the engineer review these records together, close to the equipment.

{{< v2-path "Investigate the stop" "[Alarm time](/dbms-v2/tables/log/)" "[Last temperature](/dbms-v2/cookbook/before-stop/)" "[Vibration waveform](/dbms-v2/cookbook/array-export/)" "[Work history](/dbms-v2/tables/transaction/)" "[Inspection guide](/dbms-v2/cookbook/manual-search/)" >}}

[Investigate the PRESS-07 stop](/dbms-v2/getting-started/press-incident/) · [Why process data at the edge?](/dbms-v2/getting-started/edge-platform/) · [25 industrial data recipes](/dbms-v2/cookbook/)

## Operations and troubleshooting {#operations-and-troubleshooting}

{{< v2-cards >}}
operations|Run the service|Check your deployment, monitor the server, manage access, and restore backups.
troubleshooting|Diagnose a problem|Investigate connection failures, missing rows, timing differences, and error codes.
reference|System reference|Look up settings, virtual tables, tools, and feature availability.
{{< /v2-cards >}}

## Using an earlier release? {#using-an-earlier-release}

This guide covers **8.5, 8.7, and 9.0**. A version badge marks the first release that supports a feature. Features available before 8.5 carry the 8.5.0 badge, the earliest version covered here. Check availability for your edition as well.

| Feature in use | Support and migration |
|---|---|
| DB HTTP/REST, WebAdmin, STREAM, Result Cache, MachCLI | {{< dbms_version_status "unsupported" "v8.7.0" >}} [Migration options by feature](/dbms-v2/reference/support-scope-constraints/compatibility-version/#removed-features-870) |
| Collector and legacy storage settings | {{< dbms_version_status "unsupported" "v9.0.0" >}} [Migrate data collection and settings](/dbms-v2/reference/support-scope-constraints/compatibility-version/#removed-features-900) |

[Version badges](/dbms-v2/release-notes/) · [Upgrade checklist](/dbms-v2/whats-new/upgrade/) · [Compare editions](/dbms-v2/reference/support-scope-constraints/edition/) · [Manual map](/dbms-v2/reference/manual-map/)
