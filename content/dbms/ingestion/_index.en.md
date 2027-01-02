---
type: dbms
title: Insert data
weight: 70
toc: true
description: Single-row inserts, continuous ingestion, and file loads differ in how you identify errors and decide what to retry. Choose a method based on the source location and how you need to recover from failures.
nextstep: ingestion/insert
---

**Data ingestion** turns values from devices, applications and files into rows that match the
columns of a table. A single test reading, thousands of readings per second and yesterday’s file
call for different ways to write the same temperature data.

With `INSERT`, specify values in SQL. Use `APPEND` when a collector keeps a connection open to
send a stream of rows. With `COPY … FROM FILE`, the server maps file columns to the destination
table and loads the rows.

For a file containing 60 readings, check the number of rows stored separately from the bytes
transferred. When comparing ingestion methods, measure both rows per second and how long it
takes a new reading to appear in a query.

{{< dbms-figure "ingest" >}}

## Choose a method at a glance {#choose-a-method-at-a-glance}

| Task | Recommended method | Check before you start |
|---|---|---|
| Insert one test value | [INSERT](/dbms/ingestion/insert/) | Column order and types |
| Collect a continuous stream of device readings | [Append](/dbms/ingestion/append/) | Target table, send buffer, and error callback |
| Keep a local CSV on a stage before loading | [PUT → VALIDATE COPY → COPY](/dbms/stage/transfer/#load) | PUT stores the file. COPY inserts rows. |
| Load a shared file | [Input from a stage](/dbms/stage/quick-start/#load) | READ on the stage and INSERT on the table |
| Copy a file into a table | [COPY FROM FILE](/dbms/ingestion/copy/) | Server-side path and column names |
| Insert a subset of a file or table | [INSERT SELECT](/dbms/ingestion/transform/) | Filters, type conversions, and target constraints |
| Check a CSV file for errors before loading | [VALIDATE](/dbms/ingestion/validate-load/) | Check input and target errors without writing to the table. |
| Correct and retry only the rejected rows | [Collect errors and retry](/dbms/ingestion/retry/) | Stage of rejection, stored keys, and row count |
| Load large CSV files from the shell | [machloader](/dbms/reference/command-line-tools/machloader/) | Paths on the machine running the tool and the error file |
| Keep an existing LOAD script in service | [LOAD DATA INFILE](/dbms/sql/syntax/load-data-infile-syntax/) | Supported versions and options |
| Send sensor messages over MQTT or HTTP | [Integrate with Neo](/dbms/connect/neo-bridge/) | Protocol and API endpoint |

[Transfer and load a local file](/dbms/stage/transfer/#load) · PUT saves a file. Use VALIDATE COPY and then COPY FROM FILE to insert rows.

For a one-time query, use [READ](/dbms/getting-started/first-file/) to view the data directly. Check your programming language and server version in the [SDK support matrix](/dbms/connect/sdk-support-scope/).

## If you are new to Machbase {#if-you-are-new-to-machbase}

Each setup script creates tables and inserts sample rows. Distinguish the milliseconds in these CSV
files from the nanoseconds used by the SQL scripts.

{{< sector-links "load" >}}

Use [three motor readings](/dbms/getting-started/first-sensor/) to check INSERT and SELECT, then reproduce read errors and key conflicts with [five CSV rows](/dbms/ingestion/validate-load/). After loading, compare row counts per tag, time ranges, and the proportion of NULLs against the source as well as checking the total.

## If you are writing a collector {#if-you-are-writing-a-collector}

Decide how to handle [duplicates and late arrivals](/dbms/ingestion/quality/). After a connection failure, the outcome of the last request may be uncertain. Resending the entire batch can duplicate readings. Review [retry rules](/dbms/ingestion/retry/) and [when data becomes visible](/dbms/architecture/visibility/) together.
