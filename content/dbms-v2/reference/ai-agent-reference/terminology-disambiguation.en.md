---
type: dbms-v2
title: "Terms that are easy to confuse"
weight: 70
toc: true
original: /dbms/reference/ai-agent-reference/terminology-disambiguation/
description: "Distinguish similar terms that refer to different operations."
nextstep: reference/ai-agent-reference/sql-generation-rules
---

{{< dbms_since >}}

For a request to “sample the data,” first decide **whether to calculate new statistics or keep observed values**. A report of hourly averages and a chart of 100 original data points need different SQL.

| Request | Meaning | How to verify the result |
|---|---|---|
| “Show me the average for each five-second interval.” | Aggregate values within each interval using [SAMPLE BY](/dbms-v2/query/sample/). | If the first interval contains 0 at 0 seconds and 16 at 4 seconds, the average is 8. |
| “Reduce the number of points on the chart but keep the measured times and values.” | Select a subset of the original rows with [SUBSAMPLE](/dbms-v2/query/subsample/). | For each point left on the chart, check that a single source row contains both its timestamp and its value. |

The calculated average of 8 is valid even if there is no reading of 8 in the source. A chart that selects original rows cannot create a new observation of 8 from just these two readings.

## When one term can mean different tasks {#when-one-term-can-mean-different-tasks}

| Term | Questions to distinguish the meanings | Details |
|---|---|---|
| TAG, LOG, LOOKUP, VOLATILE, TRANSACTION | Are you storing per-sensor history, event logs, editable reference values or temporary state you can regenerate? Do you need to commit several changes together? | [Core concepts](/dbms-v2/concepts/) and [Table Type Selection](/dbms-v2/schema-design/) |
| Append and SQL INSERT | Did you open an SDK stream for continuous ingestion or execute one SQL statement? Where do you read the row count and completion response? | [Common Integration Concepts](/dbms-v2/connect/concepts-common/) |
| ROLLUP | Are you reading stored aggregates or calculating statistics from the raw data on every query? | [Using ROLLUP](/dbms-v2/tables/rollup/) |
| BASETIME, BASE DISTANCE, SUMMARIZED | Are you specifying a measurement time, defining a distance axis or choosing which value to summarize? | [TAG Structure and Schema](/dbms-v2/tables/tag/table-structure-schema/) |
| AUTH KEY | Does the key authenticate a user or identify one row in a table? | [Authentication and AUTH KEY](/dbms-v2/operations/security/authentication-auth-key/) |
| Broker, Warehouse | Is the problem at the application’s connection point or on a node that stores the data? | [Editions and Cluster](/dbms-v2/concepts/concepts-edition/) |
| database, owner, tablespace | Do you want to change the logical database you connect to, the owner of an object or the storage location? | [Multiple Databases](/dbms-v2/operations/admin/multi-database/) |

Once you identify the meaning in the table, include the actual object names and SQL keywords in the question. For example, “I want to rotate the AUTH KEY for the connecting user” is clearer than “I want to change a key.” Leave the private key out of the question.

## Model status and time {#model-status-and-time}

{{< dbms_since "v9.0.0" >}}

“Running from 9 a.m.” can describe several different values.

| What to record | Data type | Example |
|---|---|---|
| Operating status | `BOOLEAN` | Running, stopped or status not yet received |
| Production date | `DATE` | March 1, 2026 |
| Daily start time | `TIME` | 9 a.m. |
| Local date and time on a schedule | `TIMESTAMP WITHOUT TIME ZONE` | A calendar entry for March 1, 2026 at 9 a.m. |
| Actual instant of a sensor reading | `DATETIME` | An instant you can use to compare the same event across regions |

Check [data type ranges](/dbms-v2/sql/types/) and [time zone handling](/dbms-v2/query/time-zones/). To distinguish a stopped device from a device whose status has not arrived, compare the condition results in [BOOLEAN and NULL](/dbms-v2/sql/types/boolean/).
