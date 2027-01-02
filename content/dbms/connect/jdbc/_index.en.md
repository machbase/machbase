---
type: dbms
title: Connect from Java with JDBC
weight: 50
toc: true
description: Check which JAR your application loads, connect from Java, then write a reading to a LOG table and retrieve it.
nextstep: connect/jdbc/prepared-types
aliases:
  - /dbms/development-tools-integration/jdbc/
  - /dbms/reference/sdk-api/jdbc/
  - /dbms-9.0/development-tools-integration/jdbc/
  - /dbms-9.0/reference/sdk-api/jdbc/
---

{{< dbms_since >}}

**JDBC (Java Database Connectivity)** is the standard Java API for connecting to a database,
executing SQL and reading results. The Machbase JDBC driver carries those requests to the
server. A temperature history application keeps a `Connection` open and reads measurements one
row at a time from a `ResultSet`.

Before deploying a Java application, check which `machbase.jar` it loads. The JAR determines which features are available even on the same server. For a first test, [check the connection](#first-query), then [insert and query LOG data](#quick-start).

{{< dbms-cards >}}
connect/jdbc/prepared-types|Prepared statements and binding|Set input types and NULLs for repeated queries
connect/jdbc/resultset-lob|Read query results|Distinguish zero from NULL and handle streams and LOBs
connect/jdbc/transaction-pooling|Transactions and connection pools|Commit, roll back, use savepoints, and return connections
connect/jdbc/append-api|Continuous ingestion|Send readings in one session and verify the result
connect/jdbc/database-metadata|Tables and feature support|Inspect schemas, keys, and features on this connection
connect/jdbc/migration-troubleshooting|Earlier versions and errors|Diagnose connection, commit, and timeout issues
{{< /dbms-cards >}}

## Test the connection without changing data {#first-query}

In the shell that runs the program, set the [shared connection variables](/dbms/connect/#common-connection-information) `MACH_HOST`, `MACH_PORT`, `MACH_USER`, and `MACHBASE_PASSWORD`. Obtain the [JDBC driver](#install-the-driver) JAR and a JDK. The build and run commands below are for Linux and macOS. In Windows Command Prompt, use a semicolon as the classpath separator and refer to the home directory as `%MACHBASE_HOME%`.

**CheckServer.java**

```java
import java.sql.*;

public class CheckServer {
    public static void main(String[] args) throws SQLException {
        String host = System.getenv().getOrDefault("MACH_HOST", "127.0.0.1");
        String port = System.getenv().getOrDefault("MACH_PORT", "5656");
        String url = "jdbc:machbase://" + host + ":" + port + "/machbasedb";
        try (Connection conn = DriverManager.getConnection(
                 url, System.getenv("MACH_USER"), System.getenv("MACHBASE_PASSWORD"));
             Statement st = conn.createStatement();
             ResultSet rs = st.executeQuery("SELECT EDITION FROM V$VERSION")) {
            if (!rs.next()) throw new SQLException("V$VERSION returned no rows");
            System.out.println(rs.getString(1));
            System.out.println(conn.getMetaData().getDriverVersion());
        }
    }
}
```

```bash
javac -encoding UTF-8 -cp "$MACHBASE_HOME/lib/machbase.jar" CheckServer.java
java -cp ".:$MACHBASE_HOME/lib/machbase.jar" CheckServer
```

For a Standard server, the first line displays `STANDARD`. The second line is the version of the JDBC driver actually loaded. If you get `No suitable driver` before the SQL runs, check the URL and make sure `machbase.jar` is on the classpath.

## Check the runtime environment {#check-the-runtime-environment}

The Machbase JDBC driver provides core JDBC 4.2 APIs with a Java 8 baseline. Use standard
JDBC APIs for connections, PreparedStatements, typed retrieval and binding, database
metadata, local transactions, and connection pools.

| Item | Value |
|------|----|
| Java bytecode baseline | Java 8 |
| Reported JDBC version | 4.2 |
| Driver version | Examples include `3.1.0` bundled with 9.0 and the earlier `3.0.0`. Check `getDriverVersion()`. |
| JDBC URL | `jdbc:machbase://<host-list>/[database]` |
| `Driver.jdbcCompliant()` | `false` |

`jdbcCompliant()` indicates full SQL-92 Entry Level compliance. A result of `false` still allows you to use the supported JDBC 4.2 features. Use the feature methods on `DatabaseMetaData` to check which optional features the application can use.

## Multiple databases {#multiple-databases}

Use the URL path or the `database` connection property to select the initial database. This example uses an `APP_A` account with access to `FACTORY_A` and a password stored in `password`.

```java
String url = "jdbc:machbase://127.0.0.1:5656/factory_a";
try (Connection conn = DriverManager.getConnection(url, "APP_A", password)) {
    System.out.println(conn.getCatalog());
    conn.setCatalog("FACTORY_A");
}
```

`getCatalog()` and `setCatalog()` synchronize with the server's current database. If both
the URL path and property specify a database, their values must match. In JDBC metadata,
a catalog is a database and a schema is an owner. Check that pooled connections restore
the initial catalog when returned. Prepared statements and append handles remain bound
to the database in which they were created.

## Install the driver {#install-the-driver}

### Use a JAR file {#use-a-jar-file}

Add `lib/machbase.jar` from the server installation to the classpath on the host running the Java application. If that host has no Machbase installation, replace the JAR path in both [connection test](#first-query) commands with the path to your copy.

```bash
java -version
javac -version
ls -l "$MACHBASE_HOME/lib/machbase.jar"
```

If `javac` is unavailable, install a JDK for compilation first. This example builds an existing `MyApp.java` using the local JAR.

```bash
javac -classpath ".:$MACHBASE_HOME/lib/machbase.jar" MyApp.java
java -classpath ".:$MACHBASE_HOME/lib/machbase.jar" MyApp
```

The JAR includes `META-INF/services/java.sql.Driver`. In JDBC 4.0 and later environments,
the driver registers automatically without
`Class.forName("com.machbase.jdbc.MachDriver")`. Existing explicit calls remain valid.

### Maven {#maven}

Choose one of the following dependency declarations for Maven or Gradle. Including both a local JAR and a repository JAR in the same application can load an unintended version.

```xml
<dependency>
    <groupId>com.machbase</groupId>
    <artifactId>machjdbc</artifactId>
    <version>{{< jdbc_version >}}</version>
</dependency>
```

### Gradle {#gradle}

```groovy
dependencies {
    implementation 'com.machbase:machjdbc:{{< jdbc_version >}}'
}
```

The [Maven package version](https://mvnrepository.com/artifact/com.machbase/machjdbc) in the example and the runtime driver version (such as `3.0.0` or `3.1.0`) are tracked separately. Choose a distribution that supports the features you need. Check the [driver version](#check-versions) and [supported methods](/dbms/connect/jdbc/database-metadata/#check-supported-features) in the runtime environment.

## Connect to the server {#connect-to-the-server}

Supply user names and passwords through environment variables or a secret manager
instead of embedding them in source code.

```java
import java.sql.Connection;
import java.sql.DriverManager;
import java.util.Properties;

String url = "jdbc:machbase://127.0.0.1:5656/machbasedb";

Properties properties = new Properties();
properties.setProperty("user", System.getenv("MACH_USER"));
properties.setProperty("password", System.getenv("MACHBASE_PASSWORD"));

try (Connection connection =
         DriverManager.getConnection(url, properties)) {
    // Execute SQL.
}
```

### Connection options {#connection-options}

Specify connection options through `Properties` or URL query parameters. Set
`randomHost` in `Properties`, or use `^` separators in a multi-host URL.

| Option | Description |
|------|------|
| `user`, `password` | Password authentication credentials |
| `TIMEZONE` | Session time zone in `+0900` format |
| `randomHost` | Selects the first connection host randomly from the list |
| `maxStatements` | Maximum cached Statements for a pooled connection |
| `CONNECTION_TIMEOUT` | Socket connection timeout in seconds. `0` means unlimited. |
| `SOCKET_TIMEOUT` | Socket read timeout in seconds. `0` means unlimited. |
| `characterEncoding` | Client character encoding |
| `AUTH_MODE` | `PASSWORD` or `CHALLENGE` |
| `AUTH_SIG_SCHEME` | `ECDSA`, `RSA_PKCS1_V15`, `RSA_PSS` |
| `AUTH_KEY_FILE` | Path to a PEM private key file |

```java
String url =
    "jdbc:machbase://127.0.0.1:5656/machbasedb?TIMEZONE=+0900";
```

<a id="jdbc-multi-host"></a>

### Multiple hosts {#multiple-hosts}

{{< dbms_since "v8.5.0" >}}

Specify multiple hosts in one JDBC URL.

| Selection | Syntax | Behavior |
|-----------|-----------|------|
| Sequential | Separate hosts with `,` | Attempts connections in URL order |
| Random start | Separate hosts with `^` | Randomly selects the first host |
| Random start | Set `randomHost=true` in `Properties` | Selects the first host at random from a list separated by commas (`,`) |

This URL tries `db2` if connecting to `db1` fails.

```java
String url =
    "jdbc:machbase://db1.example.com:5656,db2.example.com:5656/" +
    "machbasedb?CONNECTION_TIMEOUT=5";
```

The `^` separator selects the first host randomly.

```java
String url =
    "jdbc:machbase://db1.example.com:5656^db2.example.com:5656/" +
    "machbasedb?CONNECTION_TIMEOUT=5";
```

When using the `randomHost` property, separate host names with commas (`,`).

```java
Properties properties = new Properties();
properties.setProperty("randomHost", "true");

String url =
    "jdbc:machbase://db1.example.com:5656,db2.example.com:5656/" +
    "machbasedb?CONNECTION_TIMEOUT=5";
```

- Do not mix `,` and `^` separators in one URL.
- When a host refuses a connection, the driver tries the next host. If all attempts fail, `DriverManager.getConnection()` throws `SQLException`.
- {{< dbms_since "v8.7.0" >}} The driver also tries the next host after other connection-stage I/O errors, including connection timeouts and socket errors.
- `CONNECTION_TIMEOUT` applies per host attempt. Total connection wait time can therefore
  increase with the number of hosts and their response times.
- `SOCKET_TIMEOUT` limits reads on the connected socket. It does not change host selection order.

Multi-host failover applies to socket establishment for new connections or reconnections.
Even if automatic reconnection succeeds after a disconnect, do not reuse earlier Statements,
PreparedStatements, or ResultSets. It does not guarantee whether in-flight SQL succeeded
or can be safely retried. On a connection error in an active transaction, discard the
connection and retry the entire transaction according to the application idempotency policy.

## AUTH KEY authentication {#auth-key-authentication}

Public-key challenge authentication signs the server challenge with a local private
key instead of using a password.

```java
Properties properties = new Properties();
properties.setProperty("user", "app_user");
properties.setProperty("AUTH_MODE", "CHALLENGE");
properties.setProperty("AUTH_SIG_SCHEME", "ECDSA");
properties.setProperty(
    "AUTH_KEY_FILE", "/opt/machbase/keys/app_user_ecdsa.pem");

Connection connection = DriverManager.getConnection(
    "jdbc:machbase://127.0.0.1:5656/machbasedb", properties);
```

- `AUTH_MODE=CHALLENGE` does not use `password` for authentication.
- `AUTH_KEY_FILE` is required.
- If `AUTH_SIG_SCHEME` is omitted, a default scheme is selected for the key type.
- On POSIX systems, restrict private key file permissions to `600`.

## Quick start {#quick-start}

The practice account needs privileges to create tables and read and write data. Save the code below as `JdbcQuickStart.java`. If `JDBC_SENSOR` exists, the program stops at table creation. Use an empty practice database or change the table name throughout the example.

```java
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.Properties;

public class JdbcQuickStart {
    public static void main(String[] args) throws Exception {
        Properties properties = new Properties();
        properties.setProperty("user", System.getenv("MACH_USER"));
        properties.setProperty(
            "password", System.getenv("MACHBASE_PASSWORD"));

        String host = System.getenv().getOrDefault("MACH_HOST", "127.0.0.1");
        String port = System.getenv().getOrDefault("MACH_PORT", "5656");
        String url = "jdbc:machbase://" + host + ":" + port + "/machbasedb";

        try (Connection connection = DriverManager.getConnection(url, properties);
             Statement statement = connection.createStatement()) {
            statement.execute(
                "CREATE LOG TABLE jdbc_sensor " +
                "(ts DATETIME, name VARCHAR(40), value DOUBLE)");

            try (PreparedStatement insert = connection.prepareStatement(
                     "INSERT INTO jdbc_sensor VALUES (?, ?, ?)")) {
                insert.setLong(1, System.currentTimeMillis() * 1_000_000L);
                insert.setString(2, "sensor-1");
                insert.setDouble(3, 25.3);
                insert.executeUpdate();
            }

            try (ResultSet result = statement.executeQuery(
                     "SELECT name, value FROM jdbc_sensor")) {
                while (result.next()) {
                    System.out.printf(java.util.Locale.ROOT, "%s %.1f%n",
                        result.getString("NAME"),
                        result.getDouble("VALUE"));
                }
            }
        }
    }
}
```

```bash
javac -encoding UTF-8 -cp "$MACHBASE_HOME/lib/machbase.jar" JdbcQuickStart.java
java -cp ".:$MACHBASE_HOME/lib/machbase.jar" JdbcQuickStart
```

The output is `sensor-1 25.3`. `System.currentTimeMillis()` returns milliseconds. Multiply by 1,000,000 to pass a `long` in nanoseconds since the epoch to DATETIME. The ROWID example below also uses this table. After the exercise, use `DROP TABLE jdbc_sensor` only if you created the table.

## ROWID from an INSERT {#rowid-from-an-insert}

Add the snippet below inside the `try (Connection connection = ...)` block above. If you already ran the program, open a new connection to the existing `jdbc_sensor` table and run the snippet there.

After a successful single `INSERT ... VALUES` in Standard Edition, use the standard
JDBC generated keys API to retrieve the inserted row's ROWID.

```java
String sql = "INSERT INTO jdbc_sensor VALUES (?, ?, ?)";
try (PreparedStatement insert = connection.prepareStatement(
         sql, Statement.RETURN_GENERATED_KEYS)) {
    insert.setLong(1, System.currentTimeMillis() * 1_000_000L);
    insert.setString(2, "sensor-2");
    insert.setDouble(3, 26.1);
    insert.executeUpdate();

    try (ResultSet keys = insert.getGeneratedKeys()) {
        if (keys.next()) {
            java.sql.RowId rowId = keys.getRowId("ROWID");
        }
    }
}
```

The result has one `ROWID` column and at most one row. If there is no ROWID to return,
the `ResultSet` is empty. Check `DatabaseMetaData.supportsGetGeneratedKeys()` for support.
See [ROWID and INSERT Result IDs](/dbms/sql/rowid/) for differences in batches,
Append, `INSERT ... SELECT`, and UPSERT.

## Check versions {#check-versions}

```java
import java.sql.DatabaseMetaData;

DatabaseMetaData metadata = connection.getMetaData();

System.out.println(metadata.getDriverName());
System.out.println(metadata.getDriverVersion());
System.out.println(metadata.getJDBCMajorVersion()); // 4
System.out.println(metadata.getJDBCMinorVersion()); // 2
```

## Related documents {#related-documents}

| Document | Content |
|------|------|
| [PreparedStatement and Types](/dbms/connect/jdbc/prepared-types/) | Parameter metadata, named binding, SQLType, NULL, and type conversion |
| [ResultSet, Statement, and LOB](/dbms/connect/jdbc/resultset-lob/) | Typed retrieval, streams, LOBs, timeouts, and resource management |
| [Transactions and Connection Pools](/dbms/connect/jdbc/transaction-pooling/) | Standard local transactions, DataSource, and connection pools |
| [DatabaseMetaData](/dbms/connect/jdbc/database-metadata/) | Tables, columns, keys, indexes, and capabilities |
| [Append API](/dbms/connect/jdbc/append-api/) | High-speed ingestion through `MachStatement` |
| [Migration and Troubleshooting](/dbms/connect/jdbc/migration-troubleshooting/) | Migration from earlier drivers, unsupported features, and error handling |

## VECTOR values and binding {#vector-values-and-binding}

{{< dbms_since "v9.0.0" >}}

Native binding of a VECTOR requires a DBMS 9.0 Standard server and an SDK that supports CMI 4.0.5.
SQL ARRAY and VECTOR are separate types. The same numeric array does not imply the same transport
format. Do not assume an older server supports native VECTOR.

| Item | Contract |
|---|---|
| Input | `MachVector(float[])`, `MachVector(double[])`, or a numeric array for a VECTOR target |
| Queries | `getObject()` gives a MachVector, `getObject(i,float[].class)` a float array, and `getString()` numeric JSON |
| Metadata | JDBC type Types.OTHER, type name VECTOR, precision is the dimension |
| SQL NULL | Use `setObject(i,null)` or, for a VECTOR target, `setNull(i,Types.OTHER)`. Retrieval returns null and wasNull() is true. |
| Value validation | An empty array, a NULL element, exceeding the dimension, NaN or Infinity, and values outside the FLOAT32 range are rejected |

Both the MachVector constructor and toArray() create independent copies. A nonempty vector shorter than the declared dimension is padded with zeros. Binding a MachVector to `SELECT ?` without a VECTOR target, or to an integer CAST, raises a type error. The driver neither sends it as an ARRAY nor substitutes NULL. Each `addBatch()` copies the values at the time of the call. APPEND also uses VECTOR target metadata.

On a client without native VECTOR support, you can use the explicit path of converting numeric
JSON with `TO_VECTOR(?,n)` and reading it back with `VECTOR_TO_JSON(V)`. That approach also
requires a server that supports VECTOR.

See also [the runnable examples per language](/dbms/ai-search/application-integration/)
and [the VECTOR type](/dbms/sql/types/vector/).

## DFQ result metadata {#dfq-result-metadata}

{{< dbms_since "v9.0.0" >}}

Use ResultSetMetaData to check the actual types returned by READ, just as you would for SELECT. To retrieve long TEXT and BINARY values without truncation, use a suitable API such as a LOB or a stream. See the [DFQ client guide](/dbms/files/read/clients/).

## Types, cancellation and diagnostics {#types-cancellation-and-diagnostics}

{{< dbms_since "v9.0.0" >}}

The mappings follow BOOLEAN, DATE, TIME and TIMESTAMP WITHOUT TIME ZONE in order.

| Task | APIs and values |
|---|---|
| Types | `Boolean, LocalDate, LocalTime, LocalDateTime` |
| Read nanoseconds | `getObject(i, LocalTime.class)` |
| Parameters and NULL | `getParameterMetaData(), setNull(1, Types.DATE)` |
| Cancellation | `stmt.cancel(), stmt.setQueryTimeout(5)` |
| Diagnostics | `e.getSQLState(), MachErrorDetails.from(e)` |

[Cancellation and connection reuse](/dbms/connect/concepts-common/#cancel90) · [Error
positions](/dbms/reference/error-codes/#sqlstate)

A time-series SQL query can report a tie error during execution or while fetching rows. Check `getErrorCode()`, `getSQLState()` before the
next request. Error 2391 identifies a tie. SQLSTATE `21000` is shared with other errors.
[Compatibility with earlier servers](/dbms/reference/error-codes/#tie-conflict)

## Cancel a running query {#cancel-example}

After cancellation or timeout in an explicit transaction, check [transaction and cursor state](/dbms/tables/transaction/transaction/#cancel-recovery) before returning the connection to a pool.

{{< dbms_since "v9.0.0" >}}

Pass a long-running query as sql on a dedicated connection. This example requests cancellation after
200 ms. Use the original call to distinguish completion from cancellation. After error 3027, run
SELECT 1 on the same connection.

```java
import java.sql.*;
public class Cancel {
    public static void run(Connection conn, String sql) throws Exception {
        try (Statement stmt = conn.createStatement()) {
            Thread timer = new Thread(() -> {
                try { Thread.sleep(200); stmt.cancel(); }
                catch (InterruptedException e) { Thread.currentThread().interrupt(); }
                catch (SQLException e) { throw new RuntimeException(e); }
            });
            timer.start();
            try (ResultSet r = stmt.executeQuery(sql)) {
                System.out.println(r.next());
            } catch (SQLException e) {
                if (e.getErrorCode() != 3027) throw e;
                System.out.println(e.getErrorCode());
            } finally {
                timer.interrupt();
                timer.join();
            }
            try (ResultSet r = stmt.executeQuery("SELECT 1")) {
                if (r.next()) System.out.println(r.getInt(1));
            }
        }
    }
}
```

## STAGE · PUT / GET {#stage-transfer}

{{< dbms_since "v9.0.0" >}} Standard Edition

[Sample ZIP and setup](/dbms/connect/stage-transfer/#run) · [java/StageRoundTrip.java](/assets/dbms/stage/transfer/java/StageRoundTrip.java)

Import `com.machbase.jdbc.MachStage` and `java.nio.file.Paths`. Unwrap pooled connections and return them after the transfer. Call `cancelStageTransfer()` from another thread. SQLSTATE 40003 indicates an unknown completion.

```java
MachStage stage = connection.unwrap(MachStage.class);
long sent = stage.putFile(Paths.get("sensor.csv"), "@~/java.csv");
long received = stage.getFile("@~/java.csv", Paths.get("java-copy.csv"));
stage.putStream(input, "@~/java.bin");
stage.getStream("@~/java.bin", output);
```

Run the complete example from the extracted folder.

```bash
javac -cp "$MACHBASE_HOME/lib/machbase.jar" java/StageRoundTrip.java
java -cp "java:$MACHBASE_HOME/lib/machbase.jar" StageRoundTrip
```

[Transfer errors and recovery](/dbms/stage/transfer-errors/)
