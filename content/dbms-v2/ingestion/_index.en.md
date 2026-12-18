---
type: dbms-v2
title: Insert data
weight: 70
toc: true
description: Single-row inserts, continuous ingestion, and file loads differ in how you identify errors and decide what to retry. Choose a method based on the source location and how you need to recover from failures.
nextstep: ingestion/insert
---

{{< v2-figure "ingest" >}}

## Choose a method at a glance {#choose-a-method-at-a-glance}

| Task | Recommended method | Check before you start |
|---|---|---|
| Insert one test value | [INSERT](/dbms-v2/ingestion/insert/) | Column order and types |
| Collect a continuous stream of device readings | [Append](/dbms-v2/ingestion/append/) | Target table, send buffer, and error callback |
| Copy a file into a table | [COPY FROM FILE](/dbms-v2/ingestion/copy/) | Server-side path and column names |
| Insert a subset of a file or table | [INSERT SELECT](/dbms-v2/ingestion/transform/) | Filters, type conversions, and target constraints |
| Check a CSV file for errors before loading | [VALIDATE](/dbms-v2/ingestion/validate-load/) | Check input and target errors without writing to the table. |
| Correct and retry only the rejected rows | [Collect errors and retry](/dbms-v2/ingestion/retry/) | Stage of rejection, stored keys, and row count |
| Load large CSV files from the shell | [machloader](/dbms-v2/reference/command-line-tools/machloader/) | Paths on the machine running the tool and the error file |
| Keep an existing LOAD script in service | [LOAD DATA INFILE](/dbms-v2/sql/syntax/load-data-infile-syntax/) | Supported versions and options |
| Send sensor messages over MQTT or HTTP | [Integrate with Neo](/dbms-v2/connect/neo-bridge/) | Protocol and API endpoint |

For a one-time query, use [READ](/dbms-v2/getting-started/first-file/) to view the data directly. Check your programming language and server version in the [SDK support matrix](/dbms-v2/connect/sdk-support-scope/).

## If you are new to Machbase {#if-you-are-new-to-machbase}

Use [three motor readings](/dbms-v2/getting-started/first-sensor/) to check INSERT and SELECT, then reproduce read errors and key conflicts with [five CSV rows](/dbms-v2/ingestion/validate-load/). After loading, compare row counts per tag, time ranges, and the proportion of NULLs against the source as well as checking the total.

## If you are writing a collector {#if-you-are-writing-a-collector}

Decide how to handle [duplicates and late arrivals](/dbms-v2/ingestion/quality/). After a connection failure, the outcome of the last request may be uncertain. Resending the entire batch can duplicate readings. Review [retry rules](/dbms-v2/ingestion/retry/) and [when data becomes visible](/dbms-v2/architecture/visibility/) together.
