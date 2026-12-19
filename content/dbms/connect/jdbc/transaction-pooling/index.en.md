---
type: dbms
title: JDBC transactions and connection pools
weight: 30
toc: true
description: Commit two changes together or roll back to a savepoint. Check the commit state before returning the connection to the pool.
nextstep: connect/jdbc/database-metadata
aliases:
  - /dbms/development-tools-integration/jdbc/transaction-pooling/
  - /dbms/reference/sdk-api/jdbc/transaction-pooling/
  - /dbms-9.0/development-tools-integration/jdbc/transaction-pooling/
  - /dbms-9.0/reference/sdk-api/jdbc/transaction-pooling/
---

{{< dbms_since >}}

Machbase JDBC supports standard JDBC local transactions on Standard Edition TRANSACTION tables.
Cluster Edition has no TRANSACTION tables, so the transaction features on this page do not apply.

{{< dbms-path "Use one connection for a request" "Borrow a connection" "Disable auto-commit" "Run multiple statements" "Commit or roll back" "Close the results and connection" >}}

| Scenario | Action |
|---|---|
| Undo the entire request if any statement fails | [Commit and rollback](#commit-and-rollback) |
| Keep earlier changes and undo only the last attempt | [Savepoints](#savepoint) |
| Create a table and insert data in one workflow | Check [implicit commits before DDL](#ddl) |
| The next request uses another database | Check [pool return and reset](#connectionpooldatasource) |

## Create a TRANSACTION table {#create-a-transaction-table}

Run the following SQL once in the practice database. The Java snippets refer to the `Connection` from the [first connection example](/dbms/connect/jdbc/#first-query) as `connection`. Put the `import` statements before the class declaration.

```sql
CREATE TRANSACTION TABLE sensor_tx
(
    id         INTEGER PRIMARY KEY,
    parent_id  INTEGER,
    name       VARCHAR(64),
    value      DECIMAL(20, 4),
    created_at DATETIME,
    payload    BINARY
);
```

## Commit and rollback {#commit-and-rollback}

Use `setAutoCommit(false)`, `commit()`, and `rollback()`. Applications do not need to send
SQL `BEGIN` explicitly.

```java
import java.math.BigDecimal;
import java.sql.PreparedStatement;
import java.sql.SQLException;

connection.setAutoCommit(false);

try (PreparedStatement statement = connection.prepareStatement(
         "INSERT INTO sensor_tx (id, value) VALUES (?, ?)")) {
    statement.setInt(1, 1);
    statement.setBigDecimal(2, new BigDecimal("10.5000"));
    statement.executeUpdate();
    connection.commit();
} catch (SQLException exception) {
    try {
        connection.rollback();
    } catch (SQLException rollbackException) {
        exception.addSuppressed(rollbackException);
    }
    throw exception;
}
```

After a successful run, `value` for the `id=1` row is `10.5000`. Repeating the example may cause a duplicate key error. Committed rows remain in the table.

`setAutoCommit(false)` does not send `BEGIN` immediately. The transaction starts when the
first Statement runs in manual mode. After commit or rollback, auto-commit remains `false`,
and the next Statement starts a new transaction.

- Switching to `setAutoCommit(true)` first commits any active transaction.
- Calling `commit()` or `rollback()` when auto-commit is `true` raises SQLState `25000`.
- Closing a Connection rolls back unfinished transactions.
- Commit and rollback close open ResultSet objects. The Statement remains reusable.

## Roll back part of a transaction to a savepoint {#savepoint}

{{< dbms_since "v9.0.0" >}}

JDBC 3.1.0 provides `setSavepoint()` on Standard servers that support savepoints. Check `connection.getMetaData().supportsSavepoints()` first. This example changes the previously inserted `id=1` row in `sensor_tx` twice. Use a dedicated practice connection and close it afterward.

```java
if (!connection.getMetaData().supportsSavepoints()) {
    throw new java.sql.SQLFeatureNotSupportedException("Savepoint");
}
connection.setAutoCommit(false);
try (java.sql.Statement st = connection.createStatement()) {
    st.executeUpdate("UPDATE sensor_tx SET value = 11 WHERE id = 1");
    java.sql.Savepoint beforeTrial = connection.setSavepoint("before_trial");
    st.executeUpdate("UPDATE sensor_tx SET value = 99 WHERE id = 1");
    connection.rollback(beforeTrial);
    connection.releaseSavepoint(beforeTrial);
    connection.commit();
} catch (java.sql.SQLException error) {
    try {
        connection.rollback();
    } catch (java.sql.SQLException rollbackError) {
        error.addSuppressed(rollbackError);
    }
    throw error;
}
```

| Stage | `value` read on the same connection |
|---|---|
| Before the changes | 10.5000 |
| Set the savepoint | 11.0000 |
| Make the trial change | 99.0000 |
| `rollback(beforeTrial)` | 11.0000 |
| `releaseSavepoint`, then `commit` | 11.0000 on other connections as well |

Rolling back to a savepoint leaves it in place. Release it with `releaseSavepoint`, then commit or roll back the transaction. A full commit, full rollback, or connection close invalidates the savepoint object. Trying to create one with auto-commit enabled raises SQLState `25000`. Using a savepoint outside its active transaction raises `3B001`. JDBC 3.0.0 does not support this API. See also [SQL savepoint behavior](/dbms/tables/transaction/transaction/#transaction-savepoints).

## Isolation level and cursors {#isolation-level-and-cursors}

{{< dbms_version_status "changed" "v9.0.0" >}}

Call `connection.getTransactionIsolation()` to check the isolation level **reported by your current connection**.

| Driver and server | Isolation level reported by JDBC |
|---|---|
| JDBC 3.1.0 with a server reporting `TX_SAVEPOINTS=1` | `Connection.TRANSACTION_REPEATABLE_READ` |
| JDBC 3.0.0, or JDBC 3.1.0 with a server without savepoints | `Connection.TRANSACTION_SERIALIZABLE` |

Requesting a different isolation level raises `SQLFeatureNotSupportedException`. The supported holdability is `ResultSet.CLOSE_CURSORS_AT_COMMIT`. Read the required ResultSet rows before committing or run the query again after the commit.

## Behavior by table type {#behavior-by-table-type}

{{< dbms_version_status "changed" "v9.0.0" >}}

| Task | JDBC manual commit behavior in 9.0 |
|---|---|
| DML or SELECT on a TRANSACTION table | Participates in the same transaction. |
| SELECT on LOG or TAG tables | Allowed. |
| First LOG write before a TRANSACTION table change | The driver can rerun it in auto-commit mode. A later `rollback()` cannot undo it. |
| LOG write after a TRANSACTION table change | May raise error 2387. |
| TAG write | Even a standalone write is rejected with error 2388. Use a separate connection with auto-commit enabled. |
| Run DDL | Keep DDL separate from data changes because it can [commit earlier changes](#ddl). |

With JDBC in 8.7.4, a standalone TAG change in manual commit mode could be rolled back. Where earlier versions rejected DDL immediately after changes to a TRANSACTION table, 9.0 may first commit those changes. Review the [transaction scope](/dbms/tables/transaction/transaction/) for operations your existing application groups in one request.

Commit or roll back changes to multiple TRANSACTION tables in a single transaction on the same connection. If the commit response is lost, use a new connection to look up the result by business key before retrying.

## DataSource {#datasource}

Use `MachDataSource` to supply connection properties to an application server or framework.

```java
import com.machbase.jdbc.MachDataSource;
import java.sql.Connection;

MachDataSource dataSource = new MachDataSource();
dataSource.setUrl("jdbc:machbase://127.0.0.1:5656/machbasedb");
dataSource.setUser(System.getenv("MACH_USER"));
dataSource.setPassword(System.getenv("MACHBASE_PASSWORD"));
dataSource.setLoginTimeout(10);

try (Connection connection = dataSource.getConnection()) {
    // Execute SQL.
}
```

DataSource supports the URL, user, password, login timeout, log writer, and JDBC `Wrapper` contract.

## ConnectionPoolDataSource {#connectionpooldatasource}

`MachConnectionPoolDataSource` returns logical Connections without exposing physical connections.

```java
import com.machbase.jdbc.MachConnectionPoolDataSource;
import java.sql.Connection;
import javax.sql.PooledConnection;

MachConnectionPoolDataSource source =
    new MachConnectionPoolDataSource();
source.setUrl("jdbc:machbase://127.0.0.1:5656/machbasedb");
source.setUser(System.getenv("MACH_USER"));
source.setPassword(System.getenv("MACHBASE_PASSWORD"));

PooledConnection pooled = source.getPooledConnection();
try {
    try (Connection logical = pooled.getConnection()) {
        // Use the logical connection.
    }
} finally {
    pooled.close();
}
```

Only one logical handle is active per PooledConnection. Closing a logical Connection resets
the following state, then fires `connectionClosed` once.

- Roll back unfinished transactions
- Restore auto-commit
- Restore the initial catalog determined by the URL
- Restore the network timeout

Wait for `close()` on the previous logical connection to finish before borrowing another connection. Reusing a closed Connection, Statement, or DatabaseMetaData on the next request raises SQLState `08003`. Statement pooling is unsupported.

A fatal connection error in SQLState class `08` discards the physical connection and fires
`connectionErrorOccurred`. Class `23` errors, such as duplicate keys, do not indicate a damaged
connection and do not fire a connection error event.

## HikariCP {#hikaricp}

```java
import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;

HikariConfig config = new HikariConfig();
config.setJdbcUrl("jdbc:machbase://127.0.0.1:5656/machbasedb");
config.setUsername(System.getenv("MACH_USER"));
config.setPassword(System.getenv("MACHBASE_PASSWORD"));
config.setMaximumPoolSize(10);
config.setMinimumIdle(2);
config.setConnectionTimeout(30_000);
config.setIdleTimeout(600_000);
config.setMaxLifetime(1_800_000);
config.addDataSourceProperty("TIMEZONE", "+0900");

try (HikariDataSource dataSource = new HikariDataSource(config);
     Connection connection = dataSource.getConnection()) {
    // Execute SQL.
}
```

Return logical Connections promptly with try-with-resources. Do not retain returned handles.

## Network timeout {#network-timeout}

`setNetworkTimeout(executor, milliseconds)` sets the socket read timeout in milliseconds. `0` means no limit. A negative value, null executor, or executor that rejects tasks raises
`SQLException`.

An actual network timeout raises an exception in SQLState class `08` and invalidates the
physical connection. Obtain a new connection instead of reusing Statements or ResultSets from
the failed connection. I/O failures in active transactions are not retried automatically.

## DDL and prior commits {#ddl}

{{< dbms_version_status "changed" "v9.0.0" >}}

First check for a savepoint, open cursor, or active Append handle that could prevent DDL execution. Once DDL reaches the implicit commit step it may commit prior changes even if a later step fails. Calling `rollback()` after the exception cannot undo that commit. Discard the connection if the transaction could not resume.

[Check the committed rows](/dbms/tables/transaction/transaction/#ddl90)

## DDL with manual commit {#ddl-with-manual-commit}

{{< dbms_since "v9.0.0" >}}

In this exercise Java creates two tables and you verify them using SQL from another connection. Open a new Standard connection named `conn`. Use a practice database without `MB90_j49` or `MB90_j49_log`. Place `import java.sql.*;` in the Java file and run this code in the method that opened the connection.

Preparing the second `CREATE` does not commit anything. Row 1 is committed when `p.execute()` runs the DDL, while auto-commit stays `false`. After rollback, both tables remain and only row 1 is present.

```java
conn.setAutoCommit(false);
try (Statement s = conn.createStatement()) {
    s.execute("CREATE TABLE MB90_j49(id INTEGER)");
    s.execute("INSERT INTO MB90_j49 VALUES(1)");
    try (PreparedStatement p =
             conn.prepareStatement("CREATE TABLE MB90_j49_log(id INTEGER)")) {
        p.execute();
    }
    s.execute("INSERT INTO MB90_j49 VALUES(2)");
    conn.rollback();
}
```

The table named `MB90_j49_log` is created with `CREATE TABLE`, so it uses the default type in 9.0. Once the Java example successfully reaches `conn.rollback()`, run the SQL below from another connection with the same database and owner. If running just the SQL produced `ERR-02025`, check whether the Java example created the tables.

```sql
SELECT id FROM MB90_j49 ORDER BY id;
SELECT COUNT(*) FROM MB90_j49_log;
```

The first query returns one row containing `1`, and the next returns `0`. After checking, drop `MB90_j49_log` and `MB90_j49` and close the connection. For multiple updates, add one statement per `addBatch()` call and run `executeBatch()`.
