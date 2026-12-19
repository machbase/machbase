---
type: dbms
title: JDBC migration and troubleshooting
weight: 60
toc: true
description: Diagnose connection, savepoint, binding, and network errors in Java and check how earlier drivers behaved.
nextstep: reference/error-codes
aliases:
  - /dbms/development-tools-integration/jdbc/migration-troubleshooting/
  - /dbms/reference/sdk-api/jdbc/migration-troubleshooting/
  - /dbms-9.0/development-tools-integration/jdbc/migration-troubleshooting/
  - /dbms-9.0/reference/sdk-api/jdbc/migration-troubleshooting/
---

{{< dbms_since >}}

When diagnosing an error, first record **which operation failed on which connection**. A failed read and a lost commit response require different actions.

| Symptom | Checks and actions |
|---|---|
| `No suitable driver` | Check the [classpath and URL](#driver) |
| SQLState `0A000` | Compare the [features supported by the server and JAR](#unsupported) |
| SQLState `25000` or `3B001` | Check [auto-commit and savepoint lifetime](/dbms/connect/jdbc/transaction-pooling/#savepoint) |
| Query cursor closes immediately after a commit | [Read the entire result before committing](#resultset-closes-after-commit) |
| Network error with SQLState starting with `08` | [Discard the connection and check the outcome](#network) |
| SQLState `08003` after returning a connection | [Use a fresh connection and objects created on it](#closed) |

Machbase JDBC follows the Java 8 and JDBC 4.2 conventions for version reporting, metadata, type conversion, transactions, and resource management. Review the following differences if your application relies on previous behavior.

SQL savepoints can be issued with Statement on one connection. Keep the explicit SQL BEGIN and the final COMMIT or ROLLBACK on that connection. `DatabaseMetaData.supportsSavepoints()` reports support for the JDBC API.

## Migrate from an earlier driver {#migrate-from-an-earlier-driver}

| Area | Current behavior | Application checks |
|------|-----------|------------------------|
| Java/JDBC baseline | Java 8 bytecode reporting JDBC 4.2 | Run on JDK 8 or later. |
| Driver version | Examples include `3.0.0` and the `3.1.0` driver bundled with 9.0. | Record the [version your application actually loads](/dbms/connect/jdbc/#first-query). |
| Automatic discovery | JDBC service provider included | Explicit `Class.forName()` is optional. |
| ParameterMetaData | Returns JDBC precision, database type names, and Java classes | Interpret precision by type, not as storage bytes. |
| Transaction | Deferred `BEGIN` with commit and rollback support | Explicitly complete operations on Standard Edition TRANSACTION tables. |
| holdability | `CLOSE_CURSORS_AT_COMMIT` | Requery ResultSets after commit. |
| DatabaseMetaData | Standard result structure and capabilities | Use standard column names instead of driver-specific positions. |
| Type APIs | typed `getObject()`, `JDBCType`, Boolean, unsigned, LOB | Retrieve and bind using the Java classes in metadata. |
| Errors | Standard `SQLException` for invalid states | Classify errors by SQLState. |
| Timeouts | Query and network timeouts supported | Discard connections after a network timeout. |
| Connection pools | Logical connection leases and state reset | Do not reuse closed handles or metadata. |
| generated keys | Returns ROWID for a single Standard INSERT | Read `ROWID` from `getGeneratedKeys()`. |

Use named binding with a compatible server. An older server without named binding support
raises SQLState `0A000`. Switch to positional `?` parameters.

## Unsupported features {#unsupported-features}

The earlier JDBC 3.0.0 driver lacks JDBC savepoint methods such as `Connection.setSavepoint()`. With 9.0 and JDBC 3.1.0, [these methods are available](/dbms/connect/jdbc/transaction-pooling/#savepoint) on connections where `supportsSavepoints()` returns `true`. Check this on the connection you will use.

The following optional JDBC features are not supported.

- XA and distributed transactions
- Stored procedures and successful CallableStatement execution
- Scrollable or updatable ResultSets
- Statement pooling
- multiple open results
- Struct, Ref, SQLXML, and UDT type mapping
- Separate NClob storage and factories
- A Machbase-specific RowSet provider
- JDBC 4.3 sharding and request boundary APIs

Machbase DBMS 8.7.0 with an ARRAY-capable JDBC build supports `java.sql.Array`,
`createArrayOf()`, and `setArray()`. Do not apply older drivers' ARRAY restrictions. Check
the version and index conventions in [ARRAY and Selected-Column Append](/dbms/connect/jdbc/append-api/#array-and-selected-columns).

Unsupported features generally raise `SQLFeatureNotSupportedException` with SQLState
`0A000`. Check DatabaseMetaData capabilities before calling a feature.

## `No suitable driver` {#driver}

**Symptom**

`DriverManager.getConnection()` raises `No suitable driver`.

**Checks and Resolution**

1. Check that `machbase.jar` is on the runtime classpath.
2. Check that the JAR contains `META-INF/services/java.sql.Driver`.
3. Check that the URL uses `jdbc:machbase://<host>:<port>/machbasedb`.
4. Check that multiple Machbase JDBC JAR versions are not included together.

## SQLState `0A000` {#unsupported}

The selected feature or server does not support this API. Consider rolling back the whole transaction if savepoints are unavailable. Use an alternative approach for scrollable cursors and XA. Generated keys require Standard Edition and a server and JDBC driver that support ROWID. Check `DatabaseMetaData.supportsGetGeneratedKeys()`. For a named binding error, switch to positional `?` parameters.

## ResultSet closes after commit {#resultset-closes-after-commit}

This is expected. Machbase transaction holdability is `CLOSE_CURSORS_AT_COMMIT`. Consume
results before committing or run the query again afterward. Statements and PreparedStatements
remain reusable.

## LOG DML is not rolled back {#log-dml-is-not-rolled-back}

The first LOG DML executed before a TRANSACTION table change in a manual transaction may
be reexecuted with auto-commit through the compatibility path. This input cannot be rolled
back later. Use TRANSACTION tables for data that requires rollback.

## Commit multiple TRANSACTION tables together {#commit-multiple-transaction-tables-together}

Changes to multiple TRANSACTION tables on one connection commit or roll back as one transaction. If the commit response is lost, check the outcome by business key on a new connection before retrying.

## Network timeout or connection error {#network}

Discard the physical connection after a socket read timeout or a connection error in SQLState class `08`. Borrow another connection and look up the business key to see whether the changes were committed. Before retrying, check the key and processing state to prevent duplicate changes. An exception alone cannot establish the commit outcome.

## Reuse of closed pool objects {#closed}

Reusing Statements, ResultSets, or DatabaseMetaData from a closed logical Connection in the
next connection lease raises SQLState `08003`. Keep each lease's objects within its
try-with-resources scope.

## Detailed error fields {#detailed-error-fields}

{{< dbms_since "v9.0.0" >}}

Classify using `SQLException.getSQLState()`. On `MachErrorDetails.from(e)` read `getPosition()`,
`getColumnNumber()` and `getParameterNumber()`. Missing values are null. Restrict log access because
messages can contain sensitive input.
