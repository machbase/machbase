---
type: dbms
title: LOG tables
weight: 30
toc: true
description: Append alarms and events, distinguish occurrence and arrival times, search keywords, and choose retention boundaries.
nextstep: tables/log/overview-use-criteria
aliases:
  - /dbms/log-table-usage/
  - /dbms-9.0/log-table-usage/
---

{{< dbms_since >}}

A **LOG table** stores events such as messages or alarms as individual rows. `_ARRIVAL_TIME`
records when the server received a row. Include a separate time column when you also need to
know when the event occurred.

A network outage at the plant delayed yesterday’s equipment alarms until today. To investigate
failures in the order they occurred, use the event time. To find newly collected records, use the
arrival time. LOG appends each alarm and reconnection as a new row.

{{< dbms-path "Analyze your first log" "[Define one row](/dbms/tables/log/overview-use-criteria/)" "[Choose search fields](/dbms/tables/log/table-structure-schema/)" "[Create the table](/dbms/tables/log/create-alter-drop/)" "[Insert events](/dbms/tables/log/data-input-mutation/)" "[Query by time](/dbms/tables/log/query-analysis/)" >}}

<a id="start-with-the-records-you-need-ref"></a>
<a id="start-with-the-records-you-need-ref-2"></a>

## Start with the records you need {#start-with-the-records-you-need}

{{< dbms-cards >}}
tables/log/arrival-time-model|Late alarms|Compare event_time and _arrival_time and handle out-of-order arrivals
tables/log/text-search-keyword-index|Word and substring search|Compare SEARCH, ESEARCH, LIKE, and regex using timeout and pretimeout
tables/log/regex-network-query|Network events|IPV4 and IPV6 ranges, CIDR, and storing port 65535
tables/log/patterns-scenarios|Application incidents|Find errors on the same host in the same hour and group them by severity
{{< /dbms-cards >}}

| Operational issue | What to read |
|---|---|
| A recently ingested word is missing from search results | [Index selection and when updates become visible](/dbms/tables/log/index-performance/) |
| Delete records past the retention period | [Deletion boundaries and retention policies](/dbms/tables/log/operations-lifecycle/) |
| UPDATE fails or duplicate rows appear | [LOG restrictions and troubleshooting](/dbms/tables/log/constraints-errors-troubleshooting/) |

<a id="practice-environment-ref"></a>

## Practice environment {#practice-environment}

Unless stated otherwise, run the SQL in a Machbase 9.0 Standard Edition practice environment. Use
an account that can create tables and indexes. In Cluster Edition, also check [edition differences](/dbms/reference/support-scope-constraints/edition/)
and the relevant operating procedures.

Example objects start with `ch7_`. Each section creates its own tables and can be followed
independently. Before rerunning a section, confirm that its final cleanup SQL was executed.
Intentionally failing SQL is separated from the normal exercise.

`DELETE` and `TRUNCATE` remove data. `DROP` also removes the table definition. Check the names
of the practice objects you created here before cleaning up.
