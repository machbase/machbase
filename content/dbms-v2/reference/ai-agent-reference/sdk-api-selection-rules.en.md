---
type: dbms-v2
title: "Choose an SDK and execution method"
weight: 90
toc: true
original: /dbms/reference/ai-agent-reference/sdk-api-selection-rules/
description: "Compare interfaces for connections, ingestion, SQL execution, and diagnostics in the same session."
nextstep: reference/ai-agent-reference/operations-checklist
---

{{< dbms_since >}}

> The file validation result shows three rejected rows.
> Why do I see nothing in `V$INSERT_ERRORS` when I query it as the same user?

If your application uses a connection pool, first check **whether it read the errors on the connection that performed the validation**. A different connection from the pool may not show earlier diagnostics, even for the same account.

{{< v2-path "Read diagnostics within a single application request" "Borrow one connection" "Run validation" "Read and close the summary" "Check rejection reasons" "Return the connection" >}}

Compare the [client examples](/dbms-v2/files/read/clients/#validate-client) to see how to read the single result row from `VALIDATE` and then check the errors on the same connection.

## Steps for choosing an SDK {#steps-for-choosing-an-sdk}

1. Use [Choosing an integration method](/dbms-v2/connect/selection-integration-method/) to find the API for your language and framework.
2. Choose the feature for each unit of work. Continuous ingestion may call for Append, committing several changes together requires a transaction, and repeated SQL may benefit from prepared statements with positional or named binding.
3. Check [SDK support](/dbms-v2/connect/sdk-support-scope/) to see whether **the installed driver** includes the required features, such as metadata access and AUTH KEY.
4. Use the language-specific pages below to compare connection methods, options, result types and error handling.

| Environment | What to check after connecting |
|---|---|
| [C/C++ SQLCLI and ODBC](/dbms-v2/connect/cli-odbc/) | Make sure you read diagnostics from the statement handle that executed the SQL. |
| [Java JDBC](/dbms-v2/connect/jdbc/) | Keep the same `Connection` from the pool and close the preceding `ResultSet` before sending the next statement. |
| [Python](/dbms-v2/connect/python/) | Create a cursor on the open `conn`. With `dictionary=False`, use the column position to read a value from the tuple. |
| [Node.js and TypeScript](/dbms-v2/connect/node-js-typescript/) | On the same `conn`, use `await` to receive results, read the diagnostics and then call `end()`. |
| [.NET](/dbms-v2/connect/net-connector/) | Keep the same `MachConnection` and close the reader for each command. Check which `PROTOCOL` supports the features you need. |
| [Go](/dbms-v2/connect/go/#session) | Use `db.Conn(ctx)` to reserve one connection from `sql.DB` and return it after the query finishes. |

When checking [server and driver compatibility](/dbms-v2/reference/support-scope-constraints/compatibility-xma-protocol/), record the SDK package version, connection protocol and server version separately.

## Example of reading file validation results {#example-of-reading-file-validation-results}

{{< dbms_since "v9.0.0" >}}

Consider the application that ran validation in the [five-row input exercise](/dbms-v2/ingestion/validate-load/#validate).

| Order | Steps on the same physical connection | Expected result in the exercise |
|---|---|---|
| 1 | Read the summary row returned by `VALIDATE COPY`. | 2 accepted, 3 rejected, 0 inserted |
| 2 | Close the result and query `V$INSERT_ERRORS`. | One overlength value, one numeric conversion failure and one duplicate key |
| 3 | Record the source locations and causes, then check the target row count. | 0 rows because the table was empty and you only validated the data |
| 4 | Return the connection after checking diagnostics. | Keep these results separate from the next request. |

The next validation or load with error collection can replace the previous diagnostics. A regular load may leave earlier diagnostics visible. Verify actual writes using the affected row count for the current operation and a query on the target table. Retain the [locations of rejected rows](/dbms-v2/ingestion/validate-load/#locate) so you can correct only the invalid rows without resubmitting successful ones.

## Resolve ambiguous inputs {#resolve-ambiguous-inputs}

{{< dbms_since "v9.0.0" >}}

If the SQL alone does not determine the type, as with `SELECT ?`, it can appear as `UNKNOWN` at prepare time. An unresolved type at execution raises `ERR-02851`.

When a DATE is required, pass a typed NULL with a call such as JDBC’s `setNull(1, Types.DATE)`, or express the type in SQL with `CAST(? AS DATE)`. For prepared statements whose types depend on the bound values, recheck the [result metadata after execution](/dbms-v2/connect/concepts-common/#param90). See [Input type inference](/dbms-v2/connect/concepts-common/#bind90) for results from running the same statement with different values.
