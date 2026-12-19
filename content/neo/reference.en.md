---
title: "Functions, APIs and settings"
linkTitle: "Reference"
weight: 120
toc: true
---

Choose a sample to start from data. If you know a function or API name, jump to its reference in the
table below.

{{< sector-links "sample" >}}

Look up TQL functions, JSH modules, APIs and settings. For the guided path, start with [About Neo](/neo/introduction/).

|Task|Documentation|
|---|---|
| Ingest sensor data | [HTTP](/neo/api-http/) · [MQTT](/neo/api-mqtt/) · [Bridge](/neo/bridges/) |
| Build an HTTP request | [/db/query](/neo/api-http/query/) · [/db/write](/neo/api-http/write/) · [Watch](/neo/api-http/watch/) · [UI API](/neo/api-http/ui-api/) |
| Publish a message | [MQTT 3.1.1](/neo/api-mqtt/write/) · [MQTT 5](/neo/api-mqtt/writev5/) · [WebSocket](/neo/api-mqtt/mqtt-websocket/) |
| Authentication and time | [API tokens](/neo/security/) · [timeformat](/neo/options/timeformat/) · [tz](/neo/options/tz/) |
| Read, transform and emit | [SRC](/neo/tql/src/) · [MAP](/neo/tql/map/) · [GROUP](/neo/tql/group/) · [SINK](/neo/tql/sink/) · [SCRIPT](/neo/tql/script/) |
| Analyze and render | [FFT](/neo/tql/fft/) · [CHART](/neo/tql/chart/) · [GEOMAP](/neo/tql/geomap/) · [Tag Analyzer](/neo/tag-analyzer/) |
| Program in JSH | [JSH](/neo/jsh/) · [Globals](/neo/jsh/global/) · [Modules](/neo/jsh/modules/) · [Commands](/neo/jsh/commands/) |
| Connect devices and services | [OPC UA](/neo/jsh/modules/opcua/) · [MQTT](/neo/jsh/modules/mqtt/) · [HTTP](/neo/jsh/modules/http/) · [machcli](/neo/jsh/modules/machcli/) |
| Run and operate | [Shell](/neo/shell/) · [CLI](/neo/operations/command-line/) · [HCL](/neo/operations/server-config/) · [Timer](/neo/timer/) |
| Run SQL and check syntax | [Neo SQL Editor](/neo/getting-started/sql-editor/) · [DBMS SQL](/dbms/sql/) · [DDL](/dbms/sql/syntax/ddl-syntax/) · [DML](/dbms/sql/syntax/dml-syntax/) |


## Check the product scope {#scope}

Use the [Neo HTTP API](/neo/api-http/) to write into Neo. See [DBMS compatibility](/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870)
for the history of the old DBMS HTTP/REST interface. The Neo editor interprets `-- env:`.
The [DBMS reference](/dbms/sql/) defines the SQL syntax.
