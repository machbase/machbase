---
title: "Work with real-time data in Machbase Neo"
linkTitle: "About Neo"
weight: 1
toc: true
description: "Collect and analyze market data, server logs, sensor readings and trips. Choose a sample, build a dashboard and connect an app."
---

**Machbase Neo is a real-time data platform for collecting, storing, analyzing and visualizing data on one server.**
Which quote arrived just before a trade? What was CPU use when an API timed out?
For both questions, keep a timestamp and an identifier for each observation.

On an edge device you can collect and inspect data close to its source.
On an enterprise server you can bring together
events from multiple services and share dashboards and APIs. Align clocks and units before comparing
different sources.

## Follow the data {#path}

1. [Collect and connect](/neo/ingestion/). Send market files over HTTP, receive meter readings over
   MQTT or connect a database or broker with a bridge.
2. [Store and query](/neo/storage/). Record the identifier, time and value.
   Use sequence numbers for simultaneous trades and status codes for service errors.
3. [Process with TQL and JSH](/neo/processing/). Keep original rows so you can try new thresholds
   without collecting again.
4. [Analyze intervals](/neo/analysis/) to locate spikes or gaps, then share a
   [dashboard](/neo/visualization/) or provide an [app endpoint](/neo/applications/).
5. [Automate checks](/neo/automation/) and [monitor operations](/neo/operations/) for collection
   delays and storage use.

## Choose a tool {#tools}

- **SQL** queries tables. **TQL** reads and transforms input into tables, charts, files or API responses.
- Use **Tag Analyzer** to investigate an interval and **Dashboard** to monitor equipment repeatedly.
- Keep notes and executable cells together in **Worksheet**. Run scripts with **JSH** and manage the server in **Shell**.

![Dashboard, SQL and TQL on a new tab](/images/neo/create-new.png)

## Choose a starting point {#start}

Explore a sample below before installing. To run it, follow
[installation and first dashboard](/neo/getting-started/).
Neo includes the database engine. See the [DBMS guide](/dbms/) for standalone deployment, modeling,
SQL and recovery.

{{< sector-cards >}}
