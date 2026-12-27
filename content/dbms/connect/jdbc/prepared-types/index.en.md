---
type: dbms
title: JDBC PreparedStatement and data types
weight: 10
toc: true
description: Reuse a statement with different filters. Compare named and positional parameters, typed NULLs, empty values, and array lengths.
nextstep: connect/jdbc/resultset-lob
aliases:
  - /dbms/development-tools-integration/jdbc/prepared-types/
  - /dbms/reference/sdk-api/jdbc/prepared-types/
  - /dbms-9.0/development-tools-integration/jdbc/prepared-types/
  - /dbms-9.0/reference/sdk-api/jdbc/prepared-types/
---

{{< dbms_since >}}

For a query where only the sensor ID changes, prepare the SQL once and change the value at each execution. `connection` is the open connection from [Connect to the server](/dbms/connect/jdbc/#first-query). These snippets use the [sensor_tx table definition](/dbms/connect/jdbc/transaction-pooling/#create-a-transaction-table). If the table exists, skip the creation step. Import `java.sql.*` in the Java examples.

{{< dbms-path "Repeat a query with new parameters" "Prepare once" "Set values and types" "Execute and read the result" "Close the result" "Set the next value" >}}

PreparedStatement prepares SQL on the server and executes it repeatedly with different parameter values.
Machbase JDBC supports standard positional parameters and a named-parameter extension.

## ParameterMetaData {#parametermetadata}

Use `PreparedStatement.getParameterMetaData()` to inspect parameter counts and types before execution.
The same API applies to INSERT, UPDATE, and SELECT.

```java
import java.sql.ParameterMetaData;
import java.sql.PreparedStatement;

try (PreparedStatement statement = connection.prepareStatement(
         "INSERT INTO sensor_tx " +
         "(id, value, created_at) VALUES (?, ?, ?)")) {
    ParameterMetaData metadata = statement.getParameterMetaData();

    for (int index = 1; index <= metadata.getParameterCount(); index++) {
        System.out.printf(
            "%d: type=%s precision=%d scale=%d nullable=%d%n",
            index,
            metadata.getParameterTypeName(index),
            metadata.getPrecision(index),
            metadata.getScale(index),
            metadata.isNullable(index));
    }
}
```

This example only prepares the statement. Even before you supply values, it shows that the three parameters correspond to `ID`, `VALUE`, and `CREATED_AT`. No rows are inserted.

Parameter indexes start at 1. Index 0 or an index greater than the parameter count raises `SQLException`. The meaning of precision depends on the type. For numeric types, JDBC reports decimal digits, independent of the number of storage bytes. DATETIME maps to `java.sql.Types.TIMESTAMP`, while the database type name remains `DATETIME`.

## Named bind parameter {#named-bind-parameter}

The `:name` placeholder and `MachPreparedStatement.setObject(String, Object)` are Machbase
extensions. When a name occurs more than once, the value is bound to every matching position.

```java
import com.machbase.jdbc.MachPreparedStatement;

try (MachPreparedStatement statement =
         (MachPreparedStatement) connection.prepareStatement(
             "SELECT id FROM sensor_tx " +
             "WHERE id = :id OR parent_id = :id")) {
    statement.setObject("id", Integer.valueOf(10));

    try (ResultSet result = statement.executeQuery()) {
        while (result.next()) {
            System.out.println(result.getInt("ID"));
        }
    }
}
```

The query prints IDs of rows where `id=10` or `parent_id=10`. If no rows match, it prints nothing.

- The name passed to a setter can include or omit the leading colon.
- Names are case-sensitive.
- Do not mix named setters and numeric-index setters in one statement.
- An unknown name or mixed named/positional binding raises SQLState `07009`.
- An older server without named binding support raises SQLState `0A000`.

For portability, use the JDBC standard `?` placeholder and numeric-index setters. See
[Named Bind Parameter](/dbms/sql/syntax/named-bind-parameter-syntax/) for the shared syntax.

## Reexecute a prepared SELECT {#reexecute-a-prepared-select}

You can execute SELECT repeatedly with the same PreparedStatement. Close the previous ResultSet
and bind new values. The next execution returns a new ResultSet.

```java
try (PreparedStatement statement = connection.prepareStatement(
         "SELECT id, name FROM sensor_tx WHERE id = ?")) {
    ResultSetMetaData metadata = statement.getMetaData();
    System.out.println(metadata.getColumnCount());

    for (int id = 1; id <= 2; id++) {
        statement.setInt(1, id);
        try (ResultSet result = statement.executeQuery()) {
            while (result.next()) {
                System.out.println(result.getString("NAME"));
            }
        }
    }
}
```

Machbase JDBC does not support multiple open results on one Statement. Consume and close each
ResultSet before the next execution. You can retrieve prepare-time `ResultSetMetaData` again
while the Statement remains open.

## JDBC 4.2 SQLType binding {#jdbc-4-2-sqltype-binding}

Use Java 8's `JDBCType` to specify the SQL type of a parameter. This example inserts a row with `id=1`. If you ran the [commit example](/dbms/connect/jdbc/transaction-pooling/#commit-and-rollback), choose an unused ID. Reusing a primary key causes a duplicate key error.

```java
import java.math.BigDecimal;
import java.sql.JDBCType;
import java.sql.Timestamp;

try (PreparedStatement statement = connection.prepareStatement(
         "INSERT INTO sensor_tx " +
         "(id, name, value, created_at, payload) " +
         "VALUES (?, ?, ?, ?, ?)")) {
    statement.setObject(1, Integer.valueOf(1), JDBCType.INTEGER);
    statement.setObject(2, "sensor-1", JDBCType.VARCHAR);
    statement.setObject(
        3, new BigDecimal("12.3400"), JDBCType.DECIMAL, 4);
    statement.setObject(
        4, Timestamp.valueOf("2026-07-26 10:00:00"),
        JDBCType.TIMESTAMP);
    statement.setObject(5, new byte[] {1, 2, 3}, JDBCType.BINARY);
    statement.executeUpdate();
}
```

An unknown vendor `SQLType` raises `SQLFeatureNotSupportedException`. Use `BigDecimal` for
DECIMAL and NUMERIC. Values are bound with the specified scale.

### SQL NULL {#sql-null}

`setNull()` or `setObject(index, null, JDBCType)` sends SQL NULL for the target type.
The following types also support typed NULL.

- `REAL`, `BIT`, `TINYINT`, `BOOLEAN`
- `VARBINARY`, `LONGVARBINARY`, `BLOB`, `CLOB`
- `LONGVARCHAR`

NULL for an unsigned parameter is converted to the native NULL value using ParameterMetaData.
The wire NULL sentinel, one greater than the maximum unsigned data value, cannot be stored as
data. Passing that value raises SQLState `22003`.

| Machbase type | Java type | Data range |
|---------------|-----------|-------------|
| `USHORT` | `Integer` | 0~65534 |
| `UINTEGER` | `Long` | 0~4294967294 |
| `ULONG` | `BigInteger` | 0~18446744073709551614 |

Use `setNull()` to insert NULL instead of passing the sentinel directly.

## Boolean {#boolean}

`setBoolean()` and `setObject(index, value, JDBCType.BOOLEAN)` send 1 for `true` and 0 for
`false`. String input accepts only `true` and `false`, case-insensitively. Other values raise
SQLState `22018`.

## IPv4 and IPv6 {#ipv4-and-ipv6}

Use the `MachPreparedStatement` extension setters for IP address columns.

```java
import com.machbase.jdbc.MachPreparedStatement;

try (MachPreparedStatement statement =
         (MachPreparedStatement) connection.prepareStatement(
             "INSERT INTO net_log(ts, src_ip, dst_ip) VALUES (?, ?, ?)")) {
    statement.setLong(1, System.currentTimeMillis() * 1_000_000L);
    statement.setIpv4(2, "192.168.1.100");
    statement.setIpv6(3, "::1");
    statement.executeUpdate();
}
```

## Nullable metadata {#nullable-metadata}

`ParameterMetaData.isNullable()` returns `parameterNoNulls`, `parameterNullable`, or
`parameterNullableUnknown`. Do not interpret `parameterNullableUnknown` as NOT NULL. See
[Nullable Metadata Support](/dbms/connect/sdk-support-scope/#support-scope-sdk-nullable-metadata)
for rules for each SQL statement.

## Bind an empty input explicitly for encoding conversion {#bind-an-empty-input-explicitly-for-encoding-conversion}

Use a server and driver that support protocol 4.0.5. The existing NULL treatment of setString("") and setText("") remains unchanged. Pass empty text as a zero-length character stream and empty binary data as an empty byte array or a zero-length binary stream.

The following runs on a connected `connection`.

```java
try (PreparedStatement statement = connection.prepareStatement(
        "SELECT TEXT_TO_BLOB(?, 'UTF-8')")) {
    statement.setCharacterStream(1, new java.io.StringReader(""), 0);
    try (java.sql.ResultSet result = statement.executeQuery()) {
        result.next();
        byte[] bytes = result.getBytes(1);
        System.out.println(bytes.length);       // 0
        System.out.println(result.wasNull());   // false
    }
}
```

Specifying `setNull(1, java.sql.Types.LONGVARCHAR)` for the same parameter makes the result NULL.
If a new driver cannot send a genuinely empty bind to an old server, it returns an unsupported
error before transmission.
It never quietly turns it into NULL. Distinguish the error raised when INSERTing into a column that
cannot store a genuinely empty value from the behavior that preserves empty values in SELECTs and
function conversions.

## Declared versus actual length of a variable-length ARRAY {#declared-versus-actual-length-of-a-variable-length-array}

Use `Connection.createArrayOf()` and `PreparedStatement.setArray()` to pass an array of its actual length. An empty Java array is distinct from `setNull(index, Types.ARRAY)`. Check for SQL NULL before calling `getArray()` on the `java.sql.Array` returned by `result.getArray(1)` to read its elements. `ResultSetMetaData.getPrecision()` gives the declared limit. For each row, read the actual length from the returned array. Large or variable-length arrays require a server and JDBC driver that negotiate the ARRAY extension.

## Resolve ambiguous inputs {#resolve-ambiguous-inputs}

{{< dbms_since "v9.0.0" >}}

An ambiguous input is reported as UNKNOWN at prepare time. If it remains ambiguous at execution,
error 2851 can occur. Bind a typed NULL or specify the target with CAST.

[Type inference](/dbms/connect/concepts-common/#bind90)

## Bind intervals and page sizes {#paging90}

Pass integer page sizes. Floating-point binds `2.5` and `1.5` both round to 2. [Rounding and range errors](/dbms/sql/syntax/select-syntax/#page-binds)

{{< dbms_since "v9.0.0" >}}

[Prepare sample data](/dbms/connect/concepts-common/#paging90)

Run on an open connection conn. The first result contains 2 and 3.

```java
String sql = "SELECT id FROM MB90_Q45S ORDER BY id " +
             "OFFSET ? ROWS FETCH NEXT ? ROWS ONLY";
try (PreparedStatement p = conn.prepareStatement(sql)) {
    p.setLong(1, 1L);
    p.setLong(2, 2L);
    try (ResultSet r = p.executeQuery()) {
        while (r.next()) System.out.println(r.getInt(1));
    }
}
try (PreparedStatement p = conn.prepareStatement(
        "SELECT CAST(? AS INTERVAL) AS span")) {
    p.setString(1, "90 minutes");
    try (ResultSet r = p.executeQuery()) {
        if (r.next()) System.out.println(r.getString(1));
    }
}
```

Remaining results · `01:30:00`
