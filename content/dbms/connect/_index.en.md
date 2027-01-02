---
type: dbms
title: Application development and integration
weight: 110
toc: true
description: Read one row in your language of choice to test the connection, then choose an API for ingestion and queries.
nextstep: connect/selection-integration-method
aliases:
  - /dbms/development-tools-integration/
  - /dbms/reference/sdk-api/
  - /dbms/application-integration/
  - /dbms-9.0/development-tools-integration/
  - /dbms-9.0/reference/sdk-api/
  - /dbms-9.0/application-integration/
---

**Database integration** lets applications such as collectors and web services send data to a
server and use its results. The application is the **client** that makes a request. Machbase
DBMS is the **server** that checks permissions and executes it.

A **driver** translates API calls into messages the server understands and returns query results
as rows and columns. A **software development kit (SDK)** provides a driver and tools for tasks
such as writing and querying data.

A **connection** carries requests and responses. The server keeps the signed-in user and
selected database in a **session**. A transaction groups changes for a single commit and must
use one connection throughout.

{{< dbms-figure "client-request" >}}

{{< dbms_since >}}

Choose a language below to **test the connection without creating a table**. Each example reads one row from `V$VERSION` to check the server edition. If several servers or databases share that edition, also check the host and port and run `SELECT CURRENT_DATABASE()` on the same connection to verify the target database.

## Your first query by language {#sdk}

{{< dbms-cards >}}
connect/python|Python|Read one row with a DB-API cursor and close the connection
connect/jdbc|Java and JDBC|Set up the JAR, check the driver, and process a ResultSet
connect/node-js-typescript|Node.js and TypeScript|Connect from Node and distinguish result rows from metadata
connect/go|Go|Use a database/sql connection pool or a dedicated connection
connect/cli-odbc|C/C++ and ODBC|Set up SQLCLI headers, link the library, and fetch a row
connect/net-connector|.NET|Query from a .NET 8 console app with the unified connector
{{< /dbms-cards >}}

## Common connection information {#common-connection-information}

| Setting | Example for the first connection | What to check in your environment |
|---|---|---|
| `MACH_HOST` | `127.0.0.1` | Check whether the application and the server run on the same machine. For remote access use the server address. For Cluster use the Broker address. |
| `MACH_PORT` | `5656` | The port that accepts SQL requests. Check `PORT_NO` and `MACHBASE_PORT_NO` on the database server. |
| `MACH_USER` | `SYS` | This example uses the initial account in an isolated practice environment. For an application, create a separate account with the required [connection and query privileges](/dbms/operations/security/). |
| `MACHBASE_PASSWORD` | Enter at the prompt | Password for this user. The initial password for the practice account is `MANAGER`. |

The first-query examples read the environment variables above explicitly. SDKs do not automatically read these names. In Bash, set them in **the terminal where you will run the program**.

```bash
export MACH_HOST=127.0.0.1
export MACH_PORT=5656
export MACH_USER=SYS
read -r -s -p 'Machbase password: ' MACHBASE_PASSWORD
printf '\n'
export MACHBASE_PASSWORD
```

Keep passwords out of source files, command histories, and error logs. After the test, run `unset MACHBASE_PASSWORD` in the current shell. In production, supply the password through your environment's secret management system.

The [introductory Python tutorial](/dbms/getting-started/first-python/) reads `MB_HOST`, `MB_PORT`, and `MB_USER` and prompts for a password at run time. When moving to these SDK examples, set the variables above to the same host, port, and account so that you connect to the same database.

## Where to start {#where-to-start}

| Task | First step | How to verify the result |
|---|---|---|
| Prepare the server | [Check installation and connectivity](/dbms/operations/install/validation-checklist/) | Use `machsql` on the application host to check the target server |
| Read-only dashboard | [Your first Python program](/dbms/getting-started/first-python/) | Compare measurement counts, minima, and maxima by tag |
| Repeat a query with different thresholds | [Prepared statements and parameters](/dbms/connect/concepts-common/#bind90) | Check type, NULL, and time zone handling |
| Stream data from a collector | [Ingestion methods](/dbms/ingestion/), [Append support](/dbms/connect/sdk-support-scope/#append-table-type-matrix) | After flush and close, compare success and failure counts with stored rows |
| Load selected rows from a file | [Validate and retry](/dbms/ingestion/validate-load/) | Check inserted and rejected row counts on the same physical connection |
| Commit or roll back related changes together | [Transactions](/dbms/connect/concepts-common/#transaction) | Use one connection and check which rows were committed |
| Compare API capabilities | [Choose an integration method](/dbms/connect/selection-integration-method/) | Check which features the server and client support together |

## SDK references {#sdk-references}

The links below go directly to **connection tests** for each language.

| Environment | Reference |
|---|---|
| Native C/C++ or ODBC | [SQLCLI](/dbms/connect/cli-odbc/#first-query) |
| Java/Spring | [JDBC](/dbms/connect/jdbc/#first-query), [connection pooling](/dbms/connect/jdbc/transaction-pooling/) |
| Python | [Python DB-API](/dbms/connect/python/#first-query) |
| Node.js and TypeScript | [TypeScript client](/dbms/connect/node-js-typescript/#first-query) |
| C#/VB.NET | [.NET Connector](/dbms/connect/net-connector/#first-query) |
| Go | [neo-client and database/sql](/dbms/connect/go/#first-query) |

## Support by feature {#support-by-feature}

<a id="support-scope-sdk-nullable-metadata"></a>
<a id="support-scope-sdk-primary-key-metadata"></a>
<a id="support-scope-sdk-generated-rowid"></a>
<a id="support-scope-sdk-append"></a>
<a id="support-scope-sdk-auth-key"></a>
<a id="support-scope-sdk-transaction-prepare-bind"></a>

- Check [metadata support](/dbms/connect/sdk-support-scope/#support-scope-sdk-nullable-metadata) to see whether results may contain NULL and whether the client can identify key columns.
- After inserting one row, check the [ROWID](/dbms/sql/rowid/) rules and what your SDK returns.
- {{< dbms_since "v8.7.0" >}} To write only certain array positions, see [Sparse arrays and column selection in Append](/dbms/connect/data-input-load-export/array-append/).
- For authentication methods, see [AUTH KEY support](/dbms/connect/sdk-support-scope/#support-scope-sdk-auth-key).

## Handle file import and export results {#dfe--copy}

{{< dbms_since "v9.0.0" >}}

| Statement on Standard Edition | What the application reads |
|---|---|
| `VALIDATE COPY`, `VALIDATE INSERT ... SELECT` | Read the single summary row and close the result. The number of rows written is 0. |
| `COPY FROM FILE`, `INSERT ... SELECT` | Check the affected row count. After a load with `ON ERROR IGNORE`, read the diagnostic views before returning the connection. |
| `COPY TO FILE` | Read the affected row count. Verify the export with a separate `SELECT ... FROM READ(...)`. |

[Native SDK transfers](/dbms/connect/stage-transfer/) · Use a transfer-capable Standard server and client. CMI 4.0.5 alone does not indicate support. [Login negotiation and errors](/dbms/stage/transfer-errors/#support)

[Ingestion and export APIs](/dbms/connect/data-input-load-export/) · [Read validation results](/dbms/files/read/clients/#validate-client) · [Run COPY TO FILE](/dbms/files/export/clients/)

## DB HTTP/REST {#db-httprest}

{{< dbms_version_status "unsupported" "v8.7.0" >}}
The 8.5 server accepted SQL and Append requests at `/machbase` and `/machiot` on port 5657 by default. Migrate these calls to a backend that uses a supported SDK. The Coordinator management endpoint `/admin/` remains available. For HTTP or MQTT, check the [Machbase Neo](/neo/) API and the version that supports it.

[Migration from 8.5](/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870)
