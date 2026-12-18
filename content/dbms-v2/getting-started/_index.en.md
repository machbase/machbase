---
type: dbms-v2
title: Getting Started
weight: 10
toc: true
original: /dbms/getting-started/
description: Choose an exercise based on your environment and goal. If a server is already running, go straight to your first SQL query.
nextstep: getting-started/edge-platform
---

{{< dbms_since >}} Start by connecting and inserting a row. Check the version and edition listed for each exercise.

## Check your environment {#check-your-environment}

| Your situation | Where to start | What to check |
|---|---|---|
| Evaluating Machbase | [Industrial data at the edge](/dbms-v2/getting-started/edge-platform/) | Decide which data to keep on site and what to send to a central system. |
| Linux with no server installed | [Install and start on Linux](/dbms-v2/operations/install/standard-edition/#linux) | Check the server status with `machadmin -e`. |
| Windows | [Install on Windows](/dbms-v2/operations/install/standard-edition/#windows) | Check the service status and connection port. |
| Server already running | [10-minute SQL tutorial](/dbms-v2/getting-started/quick-start/) | Record a service start and compare the event time with the arrival time. |
| Using the Neo web interface | [SQL editor](/neo/sql/) | Connect to the practice database and view the results in a table. |

## From first insert to analysis {#from-first-insert-to-analysis}

Follow the sensor exercises in order. **Insert three readings for motor A → add two for motor B → aggregate in Python.** All three steps use the same table. To combine several types of plant data in one exercise, [investigate the PRESS-07 stop](/dbms-v2/getting-started/press-incident/).

{{< v2-cards >}}
getting-started/overview|Tables and SQL|Use a motor to explore rows, columns, primary keys, and measurement times.
getting-started/first-sensor|Your first sensor readings|Store three temperatures with a tag name and time.
getting-started/first-query|Analyze two motors|Add motor B and compare the latest temperatures and changes for both motors.
getting-started/first-python|Your first Python program|Summarize the five readings by sensor.
getting-started/first-file|Your first CSV file|Query a separate input file before you load its contents.
getting-started/command-cheatsheet|Command cheat sheet|Distinguish shell commands, machsql commands, and SQL.
{{< /v2-cards >}}

## Apply this to your data {#apply-this-to-your-data}

Inserting individual rows helps you understand the table structure. Next, [choose an ingestion method](/dbms-v2/ingestion/) and [design your schema](/dbms-v2/schema-design/) for real data.

{{< dbms_since "v9.0.0" >}} To share query results in Standard Edition, follow [Export your first file](/dbms-v2/files/export/getting-started/).
Use `COPY` to save the result of one statement to a local file, an S3 object, or an HTTPS destination. Check [destination options and syntax](/dbms-v2/sql/syntax/copy-syntax/). Continue with [saving results to a file](/dbms-v2/files/export/getting-started/) or [choose a task](/dbms-v2/getting-started/choose-next-doc/).
