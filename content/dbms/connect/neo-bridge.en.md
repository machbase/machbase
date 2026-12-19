---
type: dbms
toc: true
title: Find DBMS features from Machbase Neo
weight: 115
description: Check whether the web editor query and the application that writes the data use the same table and time range.
---

## Connect ingestion to visualization {#connect-ingestion-to-visualization}

{{< dbms-path "Neo and DBMS" "Equipment message" "Neo API" "DBMS table" "Analytical SQL" "Dashboard" >}}

| Task in Neo | DBMS settings to check |
|---|---|
| [SQL editor](/neo/getting-started/sql-editor/) | Time zone and filters in [SELECT](/dbms/query/select/), and edition requirements for [analytical SQL](/dbms/query/) |
| [MQTT](/neo/api-mqtt/) | Name and measurement time for [TAG](/dbms/tables/tag/), arrival time for [LOG](/dbms/tables/log/) |
| [HTTP API](/neo/api-http/) | [NULL and data types](/dbms/sql/types/), time values, and error responses |
| [Dashboards](/neo/dashboard/) | [SAMPLE BY](/dbms/query/sample/) for interval statistics, [SUBSAMPLE](/dbms/query/subsample/) to select display points |
| [TQL](/neo/tql/) | Result fields from [direct file queries](/dbms/files/read/) and aggregate SQL |
| [Import and export](/neo/import-export/) | Server file permissions for [COPY FROM FILE](/dbms/ingestion/copy/) and [rejected rows](/dbms/ingestion/retry/) |
| [JSH](/neo/jsh/) | Return types and [connection lifetime](/dbms/connect/concepts-common/) |
| [Operate Neo](/neo/operations/) | [Backup scope and recovery checks](/dbms/architecture/recovery/) |

## When Neo shows a different result {#when-neo-shows-a-different-result}

1. Check the Neo version and the version and edition of the embedded or connected DBMS.
2. Use the same user, database, session time zone, and input parameters.
3. Compare the raw SQL values with the rounded values shown in JSON or charts.
4. If you split work across requests, check whether you can keep access to transient diagnostic views tied to the same connection.

Neo's API and the HTTP feature of earlier DBMS releases are separate interfaces. See [Migrating an existing integration](/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870).
