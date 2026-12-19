---
type: dbms
title: JDBC Append API
weight: 50
toc: true
description: Stream rows into a LOG table over JDBC and reconcile callbacks and final success and failure counts with the stored rows.
nextstep: connect/data-input-load-export/array-append
aliases:
  - /dbms/development-tools-integration/jdbc/append-api/
  - /dbms/reference/sdk-api/jdbc/append-api/
  - /dbms-9.0/development-tools-integration/jdbc/append-api/
  - /dbms-9.0/reference/sdk-api/jdbc/append-api/
---

{{< dbms_since >}}

Check that the number of rows sent by the collector matches the number actually stored. A successful `executeAppendData` call covers one row. Determine the overall outcome after closing the session.

{{< dbms-path "Verify rows written over JDBC" "Open a session" "Send rows" "Check responses" "Close the session" "Verify stored row count" >}}

The Machbase Append API ingests many rows in sequence. JDBC exposes it through
`MachStatement` extension methods. This page focuses on LOG ingestion. Check the
[SDK Support Matrix](/dbms/connect/sdk-support-scope/#append-table-type-matrix) for other table types.

## API {#api}

| Method | Description |
|--------|------|
| `executeAppendOpen(tableName, errorCheckCount)` | Starts an Append session and returns column metadata. |
| `executeAppendOpen(tableName, inputColumns, errorCheckCount)` | Starts an Append session targeting selected columns or ARRAY elements in Machbase DBMS 8.7.0. |
| `executeAppendData(metadata, data)` | Sends one row. |
| `executeAppendDataByTime(metadata, time, data)` | Sends one row with a timestamp in nanoseconds. |
| `executeAppendFlush()` | Synchronizes pending responses. |
| `executeAppendClose()` | Closes the Append session. |
| `executeSetAppendErrorCallback(callback)` | Registers a row-error callback. |
| `getAppendSuccessCount()` | Returns the number of successful rows. |
| `getAppendFailureCount()` | Returns the number of failed rows. |

The public `executeAppendData()` returns `1` on success and throws `SQLException` for an
invalid internal result. Also check final success/failure counts and callback results.

## Ingestion example {#ingestion-example}

Use `connection` from a [Java session](/dbms/connect/jdbc/#first-query). Create the table below once in an empty practice database. If a table has the same name, change the name throughout the example. This example uses a `MachStatement` on a direct JDBC connection.

```sql
CREATE LOG TABLE sensor_data (
    time DATETIME,
    name VARCHAR(40),
    value DOUBLE
);
```

```java
import com.machbase.jdbc.MachStatement;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.ResultSetMetaData;
import java.sql.SQLException;
import java.util.ArrayList;

try (MachStatement statement =
         (MachStatement) connection.createStatement()) {
    ResultSet appendResult =
        statement.executeAppendOpen("sensor_data", 100);
    try {
        ResultSetMetaData metadata = appendResult.getMetaData();

        statement.executeSetAppendErrorCallback(
            (errorNumber, errorMessage, rowMessage) ->
                System.err.printf(
                    "Append error [%05d]: %s%n%s%n",
                    errorNumber, errorMessage, rowMessage));

        long baseTime = System.currentTimeMillis() * 1_000_000L;

        for (int index = 0; index < 10_000; index++) {
            ArrayList<Object> row = new ArrayList<>();
            row.add(baseTime + index);
            row.add("sensor-" + (index % 10));
            row.add(20.0 + index * 0.001);

            int result = statement.executeAppendData(metadata, row);
            if (result != 1) {
                throw new SQLException(
                    "Append failed at row " + index);
            }
        }

        statement.executeAppendFlush();
    } finally {
        try {
            statement.executeAppendClose();
        } finally {
            appendResult.close();
        }
    }

    System.out.printf("success=%d failure=%d%n",
        statement.getAppendSuccessCount(),
        statement.getAppendFailureCount());
}
```

A single run against an empty table should report `success=10000 failure=0`. Use the following SQL to check the actual counts per tag. The ten names `sensor-0` through `sensor-9` should each have 1,000 rows.

```sql
SELECT name, COUNT(*) AS samples
FROM sensor_data
GROUP BY name
ORDER BY name;
```

If the counts differ, compare the failure callbacks and final counts with the keys and timestamps of stored rows. Repeating the entire operation can duplicate successful rows. Callback messages may include original input values, so keep raw messages out of shared logs.

## ARRAY and selected columns {#array-and-selected-columns}

Here `statement` is a `MachStatement` as in the [ingestion example](#ingestion-example). Column selection is optional for sparse ARRAY input. Open the session with `executeAppendOpen(tableName, errorCheckCount)` and use the returned metadata to pass a `MachSparseArray` as the row's ARRAY value.

```java
ResultSet opened = statement.executeAppendOpen("ARRAY_APPEND_FULL_EXAMPLE", 0);
```

Start with the [standard Open example](/dbms/connect/data-input-load-export/array-append/#jdbc-full-open),
which covers connection, ingestion, Close, and queries. Pass `ID` and the ARRAY column in
declaration order. Do not add the automatic `_arrival_time` to the row.

In Machbase DBMS 8.7.0, an `executeAppendOpen()` overload accepts column names or
`ARRAY_COLUMN[position]` targets.

```java
ResultSet appendResult = statement.executeAppendOpen(
    "sensor_array",
    new String[] {"ID", "CHANNELS[0]", "CHANNELS[3]"},
    0);
```

To populate different ARRAY positions for each row, create a `MachSparseArray` with
`MachConnection.createSparseArrayOf()`. Map keys are 0-based. An empty map represents an
ARRAY with all NULL elements. Java `null` represents a NULL array.

```java
Map<Integer, Object> entries = new HashMap<Integer, Object>();
entries.put(Integer.valueOf(1), Integer.valueOf(200));
entries.put(Integer.valueOf(3), Integer.valueOf(400));

MachSparseArray sparse = connection.createSparseArrayOf(
    "INT32", 4, entries);
```

Use `java.sql.Array`, `Connection.createArrayOf()`, and `PreparedStatement.setArray()` for
dense ARRAY retrieval and prepared input. See
[Sparse ARRAY and Selected-Column Append API](/dbms/connect/data-input-load-export/array-append/)
for complete examples and target conflict rules.

SQL ARRAY element targets and `MachSparseArray` positions are 0-based. Standard JDBC
parameter positions and the slice index in `java.sql.Array.getArray(index, count)` remain
1-based. Do not mix these conventions.

## DATETIME {#datetime}

Pass Append DATETIME values as `long` epoch nanoseconds.

```java
long epochNanoseconds =
    System.currentTimeMillis() * 1_000_000L;
```

Use `executeAppendDataByTime()` for table ingestion paths that accept a separate timestamp.
Match input column order and Java types to the ResultSetMetaData returned by `executeAppendOpen()`.

## Flush and close {#flush-and-close}

1. Start a session with `executeAppendOpen()`.
2. Call `executeAppendData()` repeatedly.
3. Call `executeAppendFlush()` for an intermediate check if needed.
4. Call `executeAppendClose()` after sending all input.
5. Check success/failure counts and callback results.

Use try-with-resources and `finally` to close the Append session and Statement even on
exceptions. Save or log failed rows in the callback. Use business keys to prevent duplicate
ingestion from unconditional retries.

## Size and scope {#size-and-scope}

Ordered append shares the protocol packet limit. Keep each fully encoded row below 64KiB.
For large values such as BLOB/CLOB, check both row size and client memory usage.

Append batches on TRANSACTION tables are applied independently of SQL transactions.
Use [JDBC Transactions](/dbms/connect/jdbc/transaction-pooling/) for multiple DML operations that require rollback.
