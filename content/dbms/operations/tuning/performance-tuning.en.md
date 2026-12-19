---
type: dbms
title: "Check ingestion lag and throughput"
weight: 40
toc: true
description: "Compare the rows sent by devices with those stored in the database while adjusting batch size and connection count."
aliases:
  - /dbms/performance-tuning/performance-tuning/
  - /dbms/performance-tuning/data-input-performance/
  - /dbms-9.0/performance-tuning/performance-tuning/
  - /dbms-9.0/performance-tuning/data-input-performance/
---

{{< dbms_since >}}

A collector may buffer periodic readings and send them in a single batch. In that case, server ingestion throughput alone cannot tell you how long a reading takes to become visible. Record when the device took the measurement, when the collector sent the batch, when the database responded and when the application displayed the result. Synchronize clocks and align time zones when comparing devices.

{{< dbms-path "Break down ingestion latency" "Measurement" "Batch wait" "Server response" "Retrieve results" >}}

## Choose an ingestion path {#choose-an-ingestion-path}

[Choose an ingestion method](/dbms/ingestion/) first. The options are continuous ingestion, individual SQL statements and file loads. See [SDK input and export](/dbms/connect/data-input-load-export/) for language-specific behavior. Apply the same success criteria when comparing methods.

<a id="performance-tuning-bulk"></a>

## Measurement procedure {#measurement-procedure}

1. Prepare a representative schema, row size, and indexes.
2. Establish a baseline with one connection and a small batch.
3. Increase batch size incrementally, recording rows/s and flush and server processing response latency.
4. Observe client CPU and memory alongside server CPU, I/O, and memory.
5. Increase the connection count and compare total throughput and p95 and p99 response times. The p99 latency is the time within which 99% of requests complete. It helps you assess how much slow requests affect users.
6. Test failures, reconnections, and duplicate handling.

Choose batch size and thread count for your workload. Oversized batches require more memory and increase the amount of data to reprocess after errors. Very small batches spend more time on network round trips.

## Append operations {#append-operations}

For APPEND connections, completion, failures and retries, follow the [Shared integration concepts](/dbms/connect/concepts-common/#append-api-batch) and [APPEND support by table type](/dbms/connect/sdk-support-scope/#append-table-type-matrix). Vary the batch size and connection count. Record input throughput in rows/s, p95 and p99 latency, server acknowledgments and failure counts together.

## File loading {#file-loading}

| Method | What to reconcile before finishing the measurement |
|---|---|
| [machloader](/dbms/reference/command-line-tools/machloader/) | Exit code, summary, rejected-row file and logs |
| [VALIDATE](/dbms/sql/syntax/validate/) | Accepted and rejected row counts. Record validation time separately from load time because validation does not write to the target. |
| [COPY FROM FILE](/dbms/ingestion/validate-load/) | Rows actually inserted and the row count in the target. If collecting errors, also check `APPLY_STATUS` and the rejected count. |

A load that skips invalid rows can appear faster. State whether the measurement includes prevalidation, and compare results only after [reprocessing failed rows](/dbms/troubleshooting/item/#check-insert).

## Classify bottlenecks {#classify-bottlenecks}

| Observation | Check next |
|------|-----------|
| Client CPU saturation | Serialization, conversion, logging |
| Increasing network waits | Batches, round trips, packet loss |
| Server CPU saturation | Index count, SQL parsing, concurrency |
| Increasing storage latency | Checkpoints, device queues, retention jobs |
| Increasing memory usage | Batch buffers, connection count, caches |
| Only some nodes are slow | Key distribution, routing, per-node resources |

## Before and after changes {#before-and-after-changes}

Judge throughput improvements only after verifying successful and failed row counts. Also measure latency from ingestion start to server application, and check the impact on query performance and recovery time.
