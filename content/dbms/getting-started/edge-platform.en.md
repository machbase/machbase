---
type: dbms
toc: true
title: An industrial data platform at the edge
weight: 1
description: Use a motor stop to connect sensor measurements, business records, files, and maintenance documents.
nextstep: getting-started/overview
---

{{< dbms_since "v9.0.0" >}}

A plant produces more than readings. It also has an equipment register, work orders, emergency stop logs, and camera files. **Machbase V9** is an industrial data platform that stores data close to the machines or reads it directly from the source files. Use a common equipment ID and timestamps to analyze these records together.

{{< dbms-photo "foundry" "A robotic arm in a foundry. In the example below, temperatures, work steps, and stop alarms are recorded at different intervals." >}}

**Choose a deployment.** For independent storage, SQL, retention and recovery, follow
[DBMS installation](/dbms/operations/install/) and [model the pump data](/dbms/getting-started/pump/).
To collect MQTT messages and view them in a browser on one device, start with the
[Neo field guide](/neo/introduction/). Neo includes its database engine.

## Why process data at the edge? {#why-process-data-at-the-edge}

A single sensor in a production cell may take several readings per second. A camera records much larger images. If operators must first send every file and reading to a central system, network delays can slow their response. Running the DBMS and applications at the edge lets the plant collect and query data independently of the central network. Plan how much data the collection application must retain during an outage and how it will resend it.

{{< dbms-figure "edge" >}}

| Component | Role | Design decisions |
|---|---|---|
| Machbase DBMS | Table storage, SQL analysis, file queries and exports, search | Table keys, retention policies, and access rights |
| Machbase Neo | Ingestion over HTTP and MQTT, TQL, web SQL, and dashboards | Interfaces to use and features available in the deployed engine |
| On-site application | Calls to the ingestion SDK, alarm logic, and user interface | Clock correction, retries, and duplicate detection |
| Central service | Comparison of site aggregates and long-term storage | What to send, how often, and how to handle failed transfers |
| Embedding and language models | Convert documents to vectors and generate answers | Where models run, which data may leave the site, and how to verify answers |

## Start with one alarm {#start-with-one-alarm}

The motor on `PRESS-07` stopped at 10:00. Review the preceding five minutes to decide what to inspect next. In [From a stop alarm to maintenance records](/dbms/getting-started/press-incident/), you can query event 701 for this machine. The links below use **separate examples** for each step. For real data, choose keys that identify both site and machine so that similar equipment at different plants stays distinct.

| Investigation step | Evidence to check | Data and SQL |
|---|---|---|
| 1. Establish the stop time | Alarm time recorded by the device and arrival time at the server | [LOG history](/dbms/tables/log/arrival-time-model/) |
| 2. Check the last temperature | Latest reading taken at or before the alarm | [ASOF JOIN](/dbms/cookbook/before-stop/) |
| 3. Compare vibration and temperature | Different sampling intervals and gaps between readings | [Compare time joins](/dbms/query/joins/) |
| 4. Link the asset to work orders | Manufacturer, model, last part replaced, and job details | [LOOKUP](/dbms/tables/lookup/) and [TRANSACTION](/dbms/tables/transaction/) |
| 5. Check waveforms against images | Vibration array element order and source images | [ARRAY](/dbms/cookbook/array-export/), [MCAP](/dbms/cookbook/mcap-image/) |
| 6. Find maintenance instructions | Original instructions for similar symptoms and the inspection sequence | [Hybrid search](/dbms/cookbook/hybrid-search/) |

Suppose an alarm sounds at 10:00:00. A reading taken at 09:59:59 reaches the server at 10:00:03. Once all records are in, a query by measurement time may select that reading as the last one before the alarm. To reconstruct what the operator could actually see at the time, also record the arrival time and restrict the input to rows received by then.

A high temperature before the stop alone cannot establish the cause. Distinguish interpolated points from measurements and check the equipment model and revision date of any document you retrieve.

## Decide what to keep on site and what to share {#decide-what-to-keep-on-site-and-what-to-share}

- Retain raw readings around the stop and detailed waveforms for local analysis.
- Use [ROLLUP](/dbms/tables/rollup/) for hourly consumption and [export](/dbms/files/export/) only the reporting intervals.
- Set a [retention policy](/dbms/operations/admin/policy-data-retention/) and recovery objectives before deleting source records.

The time series analysis, DFQ, and vector search examples use 9.0 Standard. Check the [edition comparison](/dbms/reference/support-scope-constraints/edition/) for your deployment.
