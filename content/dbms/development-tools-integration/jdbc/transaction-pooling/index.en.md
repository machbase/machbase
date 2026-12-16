---
type: docs
title: '15.5.3 Transactions and Connection Pools'
weight: 30
toc: true
aliases:
  - /dbms/reference/sdk-api/jdbc/transaction-pooling/
  - /dbms-9.0/development-tools-integration/jdbc/transaction-pooling/
  - /dbms-9.0/reference/sdk-api/jdbc/transaction-pooling/
---

{{< dbms_since >}}

Machbase JDBC supports standard JDBC local transactions on Standard Edition TRANSACTION tables.
Cluster Edition has no TRANSACTION tables, so the transaction features on this page do not apply.

## Create a TRANSACTION Table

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

## Commit and Rollback

Use `setAutoCommit(false)`, `commit()`, and `rollback()`. Applications do not need to send
SQL `BEGIN` explicitly.

```java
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

`setAutoCommit(false)` does not send `BEGIN` immediately. The transaction starts when the
first Statement runs in manual mode. After commit or rollback, auto-commit remains `false`,
and the next Statement starts a new transaction.

- Switching to `setAutoCommit(true)` first commits any active transaction.
- Calling `commit()` or `rollback()` when auto-commit is `true` raises SQLState `25000`.
- Closing a Connection rolls back unfinished transactions.
- Commit and rollback close open ResultSets; Statements remain reusable.

## Isolation Level and Cursors

The supported isolation level is `Connection.TRANSACTION_SERIALIZABLE`. Requesting another
level raises `SQLFeatureNotSupportedException`.

The supported holdability is `ResultSet.CLOSE_CURSORS_AT_COMMIT`. Consume required results
before committing, or execute the query again after commit.

## Behavior by Table Type

| Operation | Behavior in a manual transaction |
|------|--------------------------|
| TRANSACTION table DML/SELECT | Participates in the transaction. |
| LOG/TAG table SELECT | Allowed. |
| First LOG DML before a TRANSACTION change | May be reexecuted with auto-commit through the compatibility path. |
| Standalone TAG DML | Participates in the transaction and can be rolled back. |
| LOG/TAG DML or DDL after a TRANSACTION change | Raises an error. |

LOG DML committed through the compatibility path is outside later rollback.

Changes to multiple TRANSACTION tables on one connection commit or roll back as one transaction. If the commit response is lost, check the outcome by business key on a new connection before retrying.

## DataSource

Use `MachDataSource` to supply connection properties to an application server or framework.

```java
import com.machbase.jdbc.MachDataSource;
import java.sql.Connection;

MachDataSource dataSource = new MachDataSource();
dataSource.setUrl("jdbc:machbase://127.0.0.1:5656/machbasedb");
dataSource.setUser("SYS");
dataSource.setPassword(System.getenv("MACHBASE_PASSWORD"));
dataSource.setLoginTimeout(10);

try (Connection connection = dataSource.getConnection()) {
    // Execute SQL.
}
```

DataSource supports the URL, user, password, login timeout, log writer, and JDBC `Wrapper` contract.

## ConnectionPoolDataSource

`MachConnectionPoolDataSource` returns logical Connections without exposing physical connections.

```java
import com.machbase.jdbc.MachConnectionPoolDataSource;
import java.sql.Connection;
import javax.sql.PooledConnection;

MachConnectionPoolDataSource source =
    new MachConnectionPoolDataSource();
source.setUrl("jdbc:machbase://127.0.0.1:5656/machbasedb");
source.setUser("SYS");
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
the following state, then fires `connectionClosed` once:

- Roll back unfinished transactions
- Restore auto-commit
- Restore the initial catalog determined by the URL
- Restore the network timeout

The next connection lease is not issued until calls on the closing logical handle finish.
A closed Connection, Statement, or DatabaseMetaData cannot be reused in the next lease; doing
so raises SQLState `08003`. Statement pooling is not supported.

A fatal connection error in SQLState class `08` discards the physical connection and fires
`connectionErrorOccurred`. Class `23` errors, such as duplicate keys, do not indicate a damaged
connection and do not fire a connection error event.

## HikariCP

```java
import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;

HikariConfig config = new HikariConfig();
config.setJdbcUrl("jdbc:machbase://127.0.0.1:5656/machbasedb");
config.setUsername("SYS");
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

## Network timeout

`setNetworkTimeout(executor, milliseconds)` sets the socket read timeout in milliseconds;
`0` means no limit. A negative value, null executor, or executor that rejects tasks raises
`SQLException`.

An actual network timeout raises an exception in SQLState class `08` and invalidates the
physical connection. Obtain a new connection instead of reusing Statements or ResultSets from
the failed connection. I/O failures in active transactions are not retried automatically.

## DDL and prior commits

{{< dbms_version_status "changed" "v9.0.0" >}}

Even with auto-commit disabled, DDL commits previous changes. Calling rollback() after an exception
cannot reverse that commit. Discard the connection if resumption fails.

[Check the committed rows](../../../rdb-table-usage/transaction/#ddl90)

## DDL with manual commit

{{< dbms_since "v9.0.0" >}}

Use a dedicated Standard connection `conn`. Preparing CREATE leaves the transaction pending.
Execution commits row 1 and keeps auto-commit disabled. Both tables and only row 1 survive rollback.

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

After checking, drop `MB90_j49_log` and `MB90_j49` and close the connection. For batches register
one statement per `addBatch()` and call `executeBatch()`.
