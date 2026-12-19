---
type: dbms
title: JDBC ResultSet, Statement, and LOBs
weight: 20
toc: true
description: Read zero, NULL, empty values, BLOBs, and CLOBs in Java. Check how commits and timeouts affect open cursors.
nextstep: connect/jdbc/transaction-pooling
aliases:
  - /dbms/development-tools-integration/jdbc/resultset-lob/
  - /dbms/reference/sdk-api/jdbc/resultset-lob/
  - /dbms-9.0/development-tools-integration/jdbc/resultset-lob/
  - /dbms-9.0/reference/sdk-api/jdbc/resultset-lob/
---

{{< dbms_since >}}

If a sensor reading appears as 0, first check whether it is actually zero or a numeric getter read SQL NULL. Here `statement` is an open `Statement` from the [first connection example](/dbms/connect/jdbc/#first-query). The following code runs even if there is no table data.

```java
try (java.sql.ResultSet rs = statement.executeQuery(
        "SELECT 0 AS measured, CAST(NULL AS INTEGER) AS missing")) {
    if (rs.next()) {
        int measured = rs.getInt(1);
        boolean firstNull = rs.wasNull();
        int missing = rs.getInt(2);
        boolean secondNull = rs.wasNull();
        System.out.println(measured + " " + firstNull);
        System.out.println(missing + " " + secondNull);
    }
}
```

The output is `0 false` followed by `0 true`. `wasNull()` reports the state of the **most recently read column**, so call it before reading another value. If you use `getObject(index, Integer.class)`, the second value is Java `null`. The `sensor_tx` example below uses the [TRANSACTION practice table](/dbms/connect/jdbc/transaction-pooling/#create-a-transaction-table).

Machbase JDBC ResultSet is a forward-only, read-only cursor. Close Connections, Statements,
and ResultSets with try-with-resources.

```java
statement.getResultSetType();        // ResultSet.TYPE_FORWARD_ONLY
statement.getResultSetConcurrency(); // ResultSet.CONCUR_READ_ONLY
```

Scrollable and updatable ResultSets are not supported. Getter calls before `next()`, after
the last row, or after close, and out-of-range column indexes raise `SQLException`.

## Typed retrieval {#typed-retrieval}

Both `getObject(index, Class<T>)` and `getObject(label, Class<T>)` are supported.

```java
import java.math.BigDecimal;
import java.sql.Timestamp;

try (ResultSet result = statement.executeQuery(
         "SELECT id, value, created_at FROM sensor_tx")) {
    while (result.next()) {
        Integer id = result.getObject("ID", Integer.class);
        BigDecimal value =
            result.getObject("VALUE", BigDecimal.class);
        Timestamp createdAt =
            result.getObject("CREATED_AT", Timestamp.class);
    }
}
```

| Java type | Typical Machbase type |
|-----------|-------------------------|
| `String` | CHAR, VARCHAR, TEXT, IPV4, IPV6, JSON |
| `Short`, `Integer`, `Long` | Integer types |
| `Float`, `Double` | Floating-point types |
| `BigDecimal` | DECIMAL, NUMERIC |
| `Boolean` | BOOLEAN |
| `Timestamp`, `Date`, `Time` | DATETIME |
| `byte[]` | BINARY |
| `Blob`, `Clob` | BLOB, CLOB |

Object getters return Java `null` for SQL NULL. Primitive getters return 0 or `false`. Call
`wasNull()` immediately afterward to check for SQL NULL. Unsupported conversions and a null
target class raise `SQLException`.

In Machbase SQL, the empty string literal `''` is SQL `NULL`. For that result column,
`ResultSetMetaData.isNullable()` returns `columnNullable`, and `getObject()` returns `null`.
The literal `''''` is a single quote character, so it is a non-NULL string.

The table lists the default Java object mappings for unsigned types.

| Machbase type | `getObject()` return type |
|---------------|-------------------------|
| `USHORT` | `Integer` |
| `UINTEGER` | `Long` |
| `ULONG` | `BigInteger` |

`SHORT` returns an `Integer` object. 32-bit `FLOAT` returns a `Float` object. BOOLEAN strings
accept only `true` and `false`.

## Character and binary streams {#character-and-binary-streams}

`setAsciiStream()`, `setBinaryStream()`, and `setCharacterStream()` provide overloads with
`int` length, `long` length, or no length. `setNCharacterStream()` and `setNString()` are
aliases for the VARCHAR path, not a separate NCHAR storage type.

ResultSet supports the following getters by index or column name.

- `getAsciiStream()`, `getBinaryStream()`
- `getCharacterStream()`, `getNCharacterStream()`
- `getNString()`

A stream shorter than its declared length, a negative length, or a length exceeding `Integer.MAX_VALUE` raises `SQLException`. The client currently loads the entire value into memory. Check the size of each value and the free heap space first.

## BLOB and CLOB {#blob-and-clob}

Use standard `Blob` and `Clob` objects to retrieve and bind BLOB/CLOB columns in LOG tables.

```java
import java.io.ByteArrayInputStream;
import java.io.StringReader;
import java.sql.Blob;
import java.sql.Clob;

try (PreparedStatement insert = connection.prepareStatement(
         "INSERT INTO event_log (payload, message) VALUES (?, ?)")) {
    insert.setBlob(1, new ByteArrayInputStream(payload));
    insert.setClob(2, new StringReader(message));
    insert.executeUpdate();
}

try (ResultSet result = statement.executeQuery(
         "SELECT payload, message FROM event_log")) {
    while (result.next()) {
        Blob payloadObject = result.getBlob("PAYLOAD");
        Clob messageObject = result.getClob("MESSAGE");

        byte[] payloadBytes = payloadObject.getBytes(
            1, (int) payloadObject.length());
        String messageText = messageObject.getSubString(
            1, (int) messageObject.length());

        payloadObject.free();
        messageObject.free();
    }
}
```

Create mutable objects with `Connection.createBlob()` and `createClob()`, then use
`setBytes()`, `setString()`, `setBinaryStream()`, `setCharacterStream()`, or `truncate()`.
Call `free()` when finished.

LOB positions are 1-based, as required by JDBC. The entire requested partial-stream range
must fit within the value. A range beyond the end raises SQLState `22003` instead of returning
a truncated result. A negative length or a length that a Java array cannot represent raises
`HY090`. Reusing an object after `free()` raises `SQLException`.

The client holds each LOB in memory in full. Check the memory needed before reading several large values at once.

## ResultSet metadata {#resultset-metadata}

Use `ResultSetMetaData.isNullable()` to check whether a SELECT result column can contain NULL. Here `result` is the returned `ResultSet` and `columnIndex` is a result column number starting at 1.

```java
ResultSetMetaData metadata = result.getMetaData();
int nullable = metadata.isNullable(columnIndex);
```

`columnNullableUnknown` does not mean NOT NULL. Check table column constraints with
`DatabaseMetaData.getColumns()` and retrieve PRIMARY KEY information separately with
`DatabaseMetaData.getPrimaryKeys()`.

## Row counts and fetch settings {#row-counts-and-fetch-settings}

The JDBC 4.2 large update API returns the affected row count as a `long`. The `DELETE` below removes matching rows. Use it only on a practice table you can empty. `executeLargeBatch()` runs statements previously added with `addBatch()`.

```java
long count = statement.executeLargeUpdate(
    "DELETE FROM sensor_tx WHERE id < 100");
long[] counts = statement.executeLargeBatch();
```

`setLargeMaxRows()` and `getLargeMaxRows()` are also available. `setMaxRows()` or
`setLargeMaxRows()` limits the number of rows retrieved from a ResultSet without changing
the Statement `fetchSize`.

## Statement lifecycle {#statement-lifecycle}

- With `closeOnCompletion()`, the Statement closes when its last ResultSet closes.
- Close the previous ResultSet before reexecuting a Statement.
- Commit closes ResultSets, but Statements and PreparedStatements remain reusable.
- Do not call `next()` and getters concurrently from multiple threads on one ResultSet.

## Cancellation and query timeout {#cancellation-and-query-timeout}

`Statement.cancel()` cancels the current statement through a separate session. If no statement
is running, it does nothing. PreparedStatement bindings and metadata are preserved.

When `setQueryTimeout(seconds)` expires, it raises `SQLTimeoutException` with SQLState
`HYT00`. After handling the exception, you can reuse the Statement for the next query.
A timeout task from a previous execution does not cancel the next execution.

To run independent queries in parallel, obtain one logical Connection per worker from a
connection pool instead of sharing one Connection. To stop an ongoing fetch, another thread
may call `close()`, `cancel()`, or `Connection.abort()`.

## Encoding conversion results and metadata {#encoding-conversion-results-and-metadata}

For BLOB_TO_TEXT, read TEXT with getString or a character stream. For TEXT_TO_BLOB, read BLOB with getBytes or a binary stream. An empty result has length 0 and wasNull()=false. SQL NULL returns null and wasNull()=true.

`CAST(... AS CHAR(n))` is an alias for VARCHAR and does not pad with spaces. The declared length of a
non-constant encoding function result is 64 MiB, but when constant folding settles the result the
metadata length can shrink to the actual value length. Check the type and length with
ResultSetMetaData, and do not mistake a small receiving or display buffer for the maximum size of the
whole result.

In DBMS 9.0, a character CAST of BLOB or BINARY is a UTF-8 decode. When you need a HEX display, use
TO_HEX on a small value or the client's binary display.
See [the function dictionary](/dbms/sql/functions/functions-full/#blob_to_text).
