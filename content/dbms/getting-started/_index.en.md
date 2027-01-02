---
type: dbms
title: Getting started
weight: 10
toc: true
description: Choose an exercise based on your environment and goal. If a server is already running, go straight to your first SQL query.
nextstep: getting-started/edge-platform
aliases:
  - /dbms-9.0/getting-started/
---

**Machbase DBMS** is a server that stores records from devices and applications and makes them
available to users through SQL. For a thermometer reporting every second, one row can hold the
sensor name, measurement time and temperature. These rows trace the change over time.

In the first exercise, connect a client, write readings to a table and read them back. Matching
the row count and values checks both the write and read paths.

{{< dbms_since >}} Start by connecting and inserting a row. Check the version and edition listed for each exercise.

## Check your environment {#check-your-environment}

| Your situation | Where to start | What to check |
|---|---|---|
| Evaluating Machbase | [Plan a deployment from edge to enterprise](/dbms/getting-started/edge-platform/) | Decide which data to keep on site and what to send to a central system. |
| Linux with no server installed | [Install and start on Linux](/dbms/operations/install/standard-edition/#linux) | Check the server status with `machadmin -e`. |
| Windows | [Install on Windows](/dbms/operations/install/standard-edition/#windows) | Check the service status and connection port. |
| Server already running | [10-minute SQL tutorial](/dbms/getting-started/quick-start/) | Record a service start and compare the event time with the arrival time. |
| Using the Neo web interface | [SQL editor](/neo/getting-started/sql-editor/) | Connect to the practice database and view the results in a table. |

## Start from a dataset {#sectors}

Check units and timestamps, then run the setup SQL once. You can explore each table and chart before
installing.

{{< sector-links "sample" >}}

## From first insert to analysis {#from-first-insert-to-analysis}

Follow the sensor exercises in order. **Insert three readings for motor A → add two for motor B → aggregate in Python.** All three steps use the same table. To combine several types of plant data in one exercise, [investigate the PRESS-07 stop](/dbms/getting-started/press-incident/).

{{< dbms-cards >}}
getting-started/overview|Tables and SQL|Use a motor to explore rows, columns, primary keys, and measurement times.
getting-started/first-sensor|Your first sensor readings|Store three temperatures with a tag name and time.
getting-started/first-query|Analyze two motors|Add motor B and compare the latest temperatures and changes for both motors.
getting-started/first-python|Your first Python program|Summarize the five readings by sensor.
getting-started/first-file|Your first CSV file|Query a separate input file before you load its contents.
getting-started/command-cheatsheet|Command cheat sheet|Distinguish shell commands, machsql commands, and SQL.
{{< /dbms-cards >}}

## Apply this to your data {#apply-this-to-your-data}

Inserting individual rows helps you understand the table structure. Next, [choose an ingestion method](/dbms/ingestion/) and [design your schema](/dbms/schema-design/) for real data.

{{< dbms_since "v9.0.0" >}} To share query results in Standard Edition, follow [Export your first file](/dbms/files/export/getting-started/).
Use `COPY` to save the result of one statement to a local file, an S3 object, or an HTTPS destination. Check [destination options and syntax](/dbms/sql/syntax/copy-syntax/). Continue with [saving results to a file](/dbms/files/export/getting-started/) or [choose a task](/dbms/getting-started/choose-next-doc/).

## A standalone server workflow {#standalone}

[Verify the installation](/dbms/operations/install/validation-checklist/) → [model data](/dbms/schema-design/) → [SQL](/dbms/sql/) → [validate loading](/dbms/ingestion/validate-load/) → [operate](/dbms/operations/admin/) → [check a restore](/dbms/cookbook/check-restore/)

Practice modeling and querying with [eight pump readings](/dbms/getting-started/pump/).
The [first Neo dashboard](/neo/getting-started/first-dashboard/) plots the same sample.
