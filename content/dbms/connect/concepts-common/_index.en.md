---
type: dbms
title: Connections, binding, and transactions
description: Decide which parts of a request must share a connection and where to resume after a failure.
nextstep: connect/sdk-support-scope
weight: 20
toc: true
aliases:
  - /dbms/development-tools-integration/concepts-common/
  - /dbms/application-integration/concepts-common/
  - /dbms-9.0/development-tools-integration/concepts-common/
  - /dbms-9.0/application-integration/concepts-common/
---

{{< dbms_since >}}

A **connection** carries requests between an application and a server. A **session** holds
server-side state such as the authenticated user and current database. **Binding** supplies
values for the placeholders in a prepared SQL statement.

A **transaction** groups changes so you can commit or roll them back together. Even when a pool
reuses connections, keep a transaction on one physical connection from start to finish.

## How long should you keep a connection? {#how-long-should-you-keep-a-connection}

Suppose a dashboard user selects machine A and then machine B. Prepare the query once and execute it again with a different sensor name. If the application is still reading the first result, close that result before reusing the statement.

{{< dbms-path "Resources for a single request" "Acquire a connection" "Prepare and bind SQL" "Execute" "Read results and diagnostics" "Close and release resources" >}}

| Task | What to complete on one physical connection | Before returning the connection |
|---|---|---|
| Ordinary SELECT | From execution through the last fetched row | Close outstanding results and cursors |
| Reuse a prepared statement | Prepare, bind, execute, and read the result | Close the previous result before changing parameters |
| Transaction | From BEGIN to COMMIT or ROLLBACK | Check for pending changes, errors, and canceled calls |
| APPEND | From handle creation through flush and close | Compare server success and failure counts with any unsent rows |
| Validate before loading | Run VALIDATE, close the result, and query the error views | Save diagnostics, then reset session state |

For a minimal program in each language, see [First connection examples](/dbms/connect/#sdk).

## TCP data transfer and connection close {#tcp-transfer}

When a dashboard polls sensors, one response may span several frames. Where supported, Machbase automatically
enables `TCP_NODELAY` on CMI TCP connections. This helps small trailing frames go out without waiting for
acknowledgment of earlier data.

| Setting | When it applies | Effect |
|---|---|---|
| `TCP_NODELAY` | During transmission | Requests prompt transmission of small writes. No server configuration is required. |
| [`TCP_LINGER_TIMEOUT`](/dbms/reference/configuration/configuration/#tcp-linger-timeout) | When the server closes TCP | Controls how long the server may wait to send pending data. |
| `SESSION_QUERY_TIMEOUT_SEC` | During SQL execution | Limits query execution time. |
| `SESSION_IDLE_TIMEOUT_SEC` | While a session is idle | Limits how long an unused session stays open. |

Read through the last row and close the result before returning the connection to the pool.
If the pool keeps the physical connection open, `TCP_LINGER_TIMEOUT` does not apply at that point.
Increasing the close timeout cannot recover rows lost by disconnecting before you finish reading.

<a id="connection-string-authentication"></a>

## Connection strings and authentication {#connection-strings-and-authentication}

Connections require a host, native port, user, and authentication information. The
default port is `5656`. Check `machbase.conf` in the deployed environment.

| Item | Check |
|------|-----------|
| Host/port | TCP reachability from the application host |
| User | Minimum privileges for the target database and tables |
| Password | Supply through environment variables or a secret manager |
| Database | SDK support for initial database selection |
| Timeouts | Connection, command, and read limits appropriate for the workload |
| Time zone | Supported option names and scope in the SDK and server |

Example `SYS`/`MANAGER` credentials are for local validation. Create dedicated accounts
for production applications. Do not record passwords in source, command history, or logs.

AUTH KEY signs challenges with a private key instead of a password. Check key formats,
file permissions, and SDK options in
[AUTH KEY Authentication](/dbms/operations/security/authentication-auth-key/)
and the driver documentation.

A pooled connection can retain the previous user's database or time zone. Check which settings the pool resets, then review [database selection](/dbms/operations/admin/multi-database/), open statements, and session settings. If each request uses a different connection, the new connection cannot see the previous session's diagnostics, even with the same login.

<a id="timezone-connection"></a>

## Time zones and time values {#time-zones-and-time-values}

Machbase `DATETIME` supports nanosecond precision. Manage the meaning of a timestamp
separately from its representation.

- Choose UTC or the business time zone as the reference for collected data.
- Fix both format and time zone when binding strings.
- Check whether the SDK expects epoch seconds, milliseconds, microseconds, or nanoseconds.
- Round-trip output time zones through the actual connection options or `TO_CHAR()` path.
- Do not interchange `NOW` and `SYSDATE` in business rules. Check their meanings in
  the SQL reference.

For string round-trip tests, compare input, query output, and output after a time zone
change on the same connection. See [SQL Functions](/dbms/sql/functions/functions-full/)
for function details.

<a id="prepared-statement"></a>

## Execute the same SQL more than once {#prepared-reuse}

Prepared statements separate SQL structure from values and support repeated execution
of the same SQL.

```text
INSERT INTO sensor_data VALUES (?, ?, ?)
SELECT value FROM sensor_data WHERE name = ? AND time >= ?
```

Check that the preparing connection and current database have not changed. Close the
statement after use. For SDK statement caches, check cache scope, eviction policy,
and reset behavior on database changes.

Some syntax positions, such as CTEs or LIMIT, may not allow parameter placeholders.
On a syntax error, check [Named Bind Parameter](/dbms/sql/syntax/named-bind-parameter-syntax/)
and SDK placeholder support before concatenating values into SQL.

<a id="parameter-binding"></a>

## Parameter types and binding {#bind-types}

| Value | Recommended method |
|---------|-----------|
| Integers/floating-point numbers | Match fixed-width language types to SQL ranges |
| Strings | Check encoding and maximum length |
| DATETIME | Use SDK time objects or the specified epoch unit |
| NULL | Specify the language NULL representation and SQL type |
| DECIMAL | Prefer the SDK exact fixed-point type over string conversion |
| Binary/IP | Use SDK-required byte arrays or dedicated types |

Positional `?` placeholders bind in occurrence order. Use named `:name` placeholders
only with supported servers and SDKs, and check repeated-name rules. Identifiers and
SQL keywords cannot be bound as values. Validate them against an allowlist before
constructing SQL.

<a id="dml-affected-rows"></a>

## DML affected-row counts {#dml-affected-row-counts}

After `INSERT`, `UPDATE`, or `DELETE`, check the SDK affected-row count. A success
response alone does not prove the intended business record changed.

- For a single-row change, check that the count is 1.
- For 0 rows, check whether no row matched or the change was already applied.
- Check error codes and exceptions separately for insufficient privileges or unsupported DML.
- Before bulk changes, check the scope with `COUNT(*)` using the same condition.
- For Append, check success/failure counts from close/server responses instead of SQL affected rows.

<a id="transaction"></a>

## Transaction {#transaction-2}

{{< dbms_version_status "changed" "v9.0.0" >}}
In 9.0 Standard, certain DDL statements can commit earlier DML before the schema change. Even in an explicit transaction, a schema change error does not imply that all earlier changes were rolled back. See [DDL and transaction boundaries](/dbms/tables/transaction/transaction/#ddl90).

Use explicit `BEGIN`, `COMMIT`, and `ROLLBACK` for relational DML on TRANSACTION tables.
Do not assume LOG/TAG Append shares the same rollback scope.

1. Check whether the SDK provides a transaction API.
2. If not, execute supported transaction-control SQL on the same connection.
3. Verify rollback and connection reuse on error paths.
4. Leave no unfinished transaction when returning a pooled connection.
5. For mixed table types, verify each statement's commit scope in advance.

See [TRANSACTION Table Transactions](/dbms/tables/transaction/transaction/) for complete SQL examples.

<a id="append-api-batch"></a>

## Append and SQL batches {#append-batch}

See [Ingest and export data](/dbms/connect/data-input-load-export/) for the available input methods and how to verify results. See [SDK Append support](/dbms/connect/sdk-support-scope/#append-table-type-matrix) for client and table type combinations. Use a dedicated connection for Append. Check flush and close results and identify any failed rows.

## Validation results and load counts {#validation}

{{< dbms_since "v9.0.0" >}}

Reading diagnostics on a different connection after validating a file can produce an empty result or show another execution. Complete these steps on the same connection.

1. Read the summary row from `VALIDATE COPY` or `VALIDATE INSERT` and close the result. Validation writes no rows.
2. Check `EXECUTION_ID`, `TARGET_TABLE`, `STATUS`, and the rejected rows in the [diagnostic views](/dbms/reference/system-catalog/virtual-table-full/#insert-errors). A SQL error during preparation may leave results from a previous run in place.
3. If you loaded data using `ON ERROR IGNORE`, also check the commit state in `APPLY_STATUS`. A normal load or `ON ERROR STOP` may leave previous diagnostics in place.
4. Record the information you need, then run `ALTER SESSION SET CLEAR_INSERT_ERRORS=ON` before returning the connection. Run the operation again if you need fresh diagnostics.

The optional error preview captures input values in addition to the standard diagnostics. You can read basic diagnostics without enabling it. See the [JDBC, Python, and Go examples](/dbms/files/read/clients/#validate-client).

<a id="error-handling-retry"></a>

## Error handling and retries {#error-handling-and-retries}

Classify errors as connection, authentication/authorization, SQL/schema, data, or resource exhaustion.

- Retry only disconnects and transient timeouts, with bounded attempts and backoff.
- Do not automatically retry authentication, privilege, syntax, or type errors before fixing them.
- Clean up statements, cursors, Append handles, and connections before retrying.
- Make INSERT retries idempotent with business keys or duplicate-handling policies.
- Log server error codes and messages, excluding credentials and raw sensitive data.
- Validate failed pooled connections before returning them, or discard them.

| Symptom | Next step |
|---|---|
| Timeout before connecting | Start with the IP address, native port, and Broker status |
| Cancellation requested during SQL execution | Wait for the original call to finish and check its error number before deciding whether to reuse the connection |
| No response after sending | Some rows may already be stored. Check by business key and resend only the missing rows. |
| Syntax, privilege, or type error | Correct the input or privileges and retest with a small request in the same scope |

See [Diagnose by symptom](/dbms/troubleshooting/) and [SQLSTATE classes](/dbms/reference/sqlstate/).

## Prepared statements and type inference {#bind90}

{{< dbms_since "v9.0.0" >}}

Send one statement per request. Preparation infers each input from the surrounding expression. Here
id is INTEGER and tm is DATETIME.

| SQL | Input type |
|---|---|
| `id = ?` | INTEGER |
| `tm BETWEEN ? AND ?` | DATETIME, DATETIME |
| `LIMIT ? OFFSET ?` | LONG, LONG |
| `CAST(? AS TIME(6))` | TIME(6) |
| `? + ?` | UNKNOWN, UNKNOWN |

UNKNOWN is resolved from values at execution. Inspect result metadata after each execution because
types may change. If NULL leaves the type ambiguous, bind a typed NULL or use CAST. [Python
example](/dbms/connect/python/#bind90)

## Cancel execution and reuse the connection {#cancel90}

After cancellation or timeout in an explicit transaction, check [transaction and cursor state](/dbms/tables/transaction/transaction/#cancel-recovery) before returning the connection to a pool.

{{< dbms_since "v9.0.0" >}}

To cancel a synchronous operation, request cancellation from another thread. Even after the cancellation API returns, keep the statement and connection open until the original call finishes. Error 3027 from that call confirms cancellation. If it finished before cancellation, use its normal result.

Native 4.0.5 or later connections with a cancellation key can run the next statement without logging
in again. Check individual rows before retrying an array operation as some may persist. Wait for
completion and restore session settings before returning a pooled connection.

### Check cancellation by stage {#check-cancellation-by-stage}

You can cancel during preparation, execution, array execution, or FETCH. A late request does not cancel the next statement. Canceling a specific statement leaves other statements running. Connection-level cancellation targets the current request. A canceled SQLCLI call returns HY008. In JDBC, call setQueryTimeout(5) before execution to set a five-second limit.

[SQLCLI](/dbms/connect/cli-odbc/#cancel-example) · [JDBC](/dbms/connect/jdbc/#cancel-example) · [Node.js](/dbms/connect/node-js-typescript/#cancel-example) · [.NET](/dbms/connect/net-connector/#cancel-example) · [Go](/dbms/connect/go/#cancel-example)

## Parameter and result metadata {#param90}

{{< dbms_since "v9.0.0" >}}

Here id is INTEGER and price is DECIMAL(12,3). Check the type at each position in the SQL statement, even for repeated names. A single value bound by name is validated at each occurrence.

| SQL | Prepare |
|---|---|
| `id = :x OR price = :x` | INTEGER, DECIMAL(12,3) |
| `id + 1 = ?` | LONG |
| `price IN (?, ?)` | DECIMAL(12,3), DECIMAL(12,3) |
| `TO_DATE(?, ?)` | VARCHAR, VARCHAR |
| `? + 1` | INTEGER |
| `ABS(?)`, `? IS NULL` | UNKNOWN |

Inspect the target column for INSERT and UPDATE parameters. A later execution does not inherit the
previous types. Native 4.0.4 and earlier may report VARCHAR(255) or fail to prepare ambiguous
inputs. Cast each operand explicitly.

| SQL | Value | Result |
|---|---|---|
| `SELECT ? + ?` | 1, NULL | NULL |
| `SELECT ? IS NULL` | NULL | TRUE |
| `SELECT ?` | NULL | 2851 / 42P18 |
| `SELECT ?` | TypedNull("DATE") | DATE NULL |
| `SELECT CAST(? AS INTEGER)` | NULL | INTEGER NULL |

| SDK | Prepare | Execute |
|---|---|---|
| SQLCLI | SQLDescribeParam, SQL_UNKNOWN_TYPE | SQLDescribeCol |
| JDBC | getParameterMetaData(), UNKNOWN, Types.OTHER | ResultSet.getMetaData() |
| Python | describe_parameters(sql) | cur.column_metadata |
| Node.js | stmt.getParameters(), spinerType | stmt.getColumns() |
| .NET | Prepare(), GetParameterType(0), MachDBType.UNKNOWN | reader.GetFieldType(0) |

SQLCLI and JDBC parameter numbers start at 1. The other positions here start at 0. Check the JDBC
type name because Types.OTHER also includes VECTOR. In .NET use an explicitly prepared parameterized
query for Native binds.

## Bind intervals and page sizes {#paging90}

{{< dbms_since "v9.0.0" >}}

Prepare the [shared data](/dbms/sql/syntax/select-syntax/#order90) and run the examples below. The first request skips one row and returns 2 and 3.

[JDBC](/dbms/connect/jdbc/prepared-types/#paging90) · [Python](/dbms/connect/python/#paging90) · [Node.js](/dbms/connect/node-js-typescript/#paging90) · [.NET](/dbms/connect/net-connector/#paging90)

Pass integer counts to keep the exact page size in any driver. For floating-point inputs see [rounding of pagination binds](/dbms/sql/syntax/select-syntax/#page-binds).
