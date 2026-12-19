---
title: "An industrial data platform at the edge"
linkTitle: "About Neo"
weight: 1
toc: true
---

When did the vibration rise before the pump stopped? With measurement times and readings stored close to the pump,
two shifts can inspect the same interval. Machbase Neo is an **industrial data platform at the edge**.
One server collects, stores, processes and visualizes equipment data.

## Follow a reading {#path}

| Stage | Task for one pump | What to check |
|---|---|---|
| [Connect](/neo/ingestion/) | Receive MQTT messages from a sensor or HTTP requests from a gateway. | Tag, measurement time and units |
| [Process](/neo/processing/) | Select rows in TQL or express a rule in JSH. | Two matching rows |
| [Store and query](/neo/storage/) | Keep the source readings in a TAG table and query the embedded DBMS. | Eight rows, mean 3.25 mm/s |
| [Analyze](/neo/analysis/) | Find the spike and inspect frequencies in a separately sampled waveform. | Peak and measurement time |
| [Use the result](/neo/visualization/) | Share a dashboard or feed an [application](/neo/applications/). | Both shifts see the same interval |

You can normalize units before storage or store the original readings and apply several rules later.
The exercises keep the originals, so changing a threshold does not require another capture.

## Choose a tool {#tools}

- **SQL** queries tables. **TQL** reads and transforms input into tables, charts, files or API responses.
- Use **Tag Analyzer** to investigate an interval and **Dashboard** to monitor equipment repeatedly.
- Keep notes and executable cells together in **Worksheet**. Run scripts with **JSH** and manage the server in **Shell**.

![Dashboard, SQL and TQL on a new tab](/images/neo/create-new.png)

## Choose a starting point {#start}

Start with [installation and a first dashboard](/neo/getting-started/), go to [analysis](/neo/analysis/) for existing data,
or open the [industry cookbook](/neo/cookbook/) for a specific problem. Neo includes its database engine.
The [DBMS technical guide](/dbms/) covers standalone installation, modeling, SQL syntax, operations and recovery.
