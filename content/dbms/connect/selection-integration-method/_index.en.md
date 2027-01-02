---
type: dbms
title: Choose an integration method
description: Choose an interface for your team's programming language based on where the app runs and how it handles results.
nextstep: connect/concepts-common
weight: 10
toc: true
aliases:
  - /dbms/development-tools-integration/selection-integration-method/
  - /dbms/application-integration/selection-integration-method/
  - /dbms/application-integration/guide-drivers/
  - /dbms-9.0/development-tools-integration/selection-integration-method/
  - /dbms-9.0/application-integration/selection-integration-method/
  - /dbms-9.0/application-integration/guide-drivers/
---

{{< dbms_since >}}

Choose an integration by identifying **who sends the data and who consumes it**. A collector can
keep an SDK connection open and stream readings. For a daily file, validating and loading one
file at a time makes it easier to identify what needs another attempt.

## Start with the application's task {#start-with-the-application-s-task}

| Field task | Recommended approach | How to verify success |
|---|---|---|
| Continuous measurements from field equipment | [Append API](/dbms/connect/data-input-load-export/#append) | Compare the number of submissions with the server's processing results |
| Display filtered charts on a dashboard | [Prepared statements](/dbms/connect/concepts-common/#prepared-statement) | Check the time zone, query range, NULL handling, and result types |
| Commit or roll back several changes within one operation | [Transactions on TRANSACTION tables](/dbms/tables/transaction/transaction/) | Confirm that the transaction starts and ends on the same physical connection |
| Bulk load a CSV file on the application host | [machloader](/dbms/reference/command-line-tools/machloader/) | Compare the client input file with logs and rejected rows |
| Validate a file the database server reads | [VALIDATE COPY](/dbms/ingestion/validate-load/) | Check valid and rejected counts and confirm that validation inserted 0 rows |

For example, if you build both a production line collector and a charting application, give the collector a dedicated Append connection and the charting app a read-only connection. Keep ingestion and long-running report queries on separate connections.

<a id="selection-guide-integration-method"></a>

## Selection criterion {#selection-criterion}

| Requirement | First option to consider |
|----------|------------------|
| Native C/C++ collector | SQLCLI |
| ODBC manager/DSN application | ODBC |
| Java/Spring | JDBC |
| Python analytics/automation | `machbaseapi` |
| C#/VB.NET | .NET Connector |
| Go collector/service | Use `database/sql` with [neo-client](/dbms/connect/go/). The `machgo` API in v1 differs from v2. |
| Node.js/TypeScript backend | `@machbase/ts-client` |
| R analytics | Machbase ODBC driver with RODBC |
| Bulk file ingestion/export | machloader, csvimport, csvexport |
| Continuous bulk TAG/LOG ingestion | The chosen SDK's Append API |

Keep direct connections to port 5656 on the backend. Have it run only the queries the browser needs and return the results to the web page. [Neo HTTP](/neo/api-http/) and [Neo MQTT](/neo/api-mqtt/) are Neo services, separate from the native DBMS port.

## How to choose {#how-to-choose}

1. Choose an official driver maintainable in the application language.
2. Check port 5656 connectivity, operating system support, and runtime compatibility.
3. Identify required SQL, prepared statement, Append, and transaction features.
4. Check actual support in the [SDK Feature Matrix](/dbms/connect/sdk-support-scope/).
5. Round-trip sample timestamps, NULLs, numbers, and strings.
6. Load-test target row sizes, concurrent connections, and batch sizes.

Check flush timing, server responses, reconnection, and failed-row handling in the SDK you use for Append. Check explicit transaction support for TRANSACTION DML. Do not assume that TAG and LOG Appends will roll back with that DML.

<a id="distinction-sdk-api-canonical-owner"></a>

<a id="detailed-documentation-by-topic-ref"></a>

## Detailed documentation by topic {#detailed-documentation-by-topic}

| Topic | Detailed documentation |
|------|------|
| SDK installation, connections, APIs, complete code | [First query by language](/dbms/connect/#sdk) |
| Shared authentication, binding, transactions, retries | [Common Integration Concepts](/dbms/connect/concepts-common/) |
| SDK feature support | [SDK Feature Support](/dbms/connect/sdk-support-scope/) |
| SQL, configuration, command-line details | [SQL reference](/dbms/sql/), [system reference](/dbms/reference/) |
| Choose ingestion/export methods | [Data Ingestion and Export](/dbms/connect/data-input-load-export/) |

After choosing an integration method, run its SDK installation and connection examples.
Check both documented versions and actual deployment artifacts for feature support.
