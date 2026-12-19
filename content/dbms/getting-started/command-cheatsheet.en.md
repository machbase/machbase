---
type: dbms
title: Command cheat sheet
weight: 30
toc: true
description: Learn which commands run on the server host, which run on the client, and which SQL statements to enter after connecting.
nextstep: getting-started/choose-next-doc
aliases:
  - /dbms-9.0/getting-started/command-cheatsheet/
---

{{< dbms_since >}}

## Where do I type a command? {#where-do-i-type-a-command}

| What you see | Where to type | What you can do |
|---|---|---|
| Prompts such as `$`, `C:\>`, or `PS>` | Operating system terminal | Connect with `machsql`. On the server host, check status with `machadmin`. |
| `Mach>` | machsql | Run SQL and built-in commands such as `SHOW TABLES;` and `DESC`. |
| [Neo SQL editor](/neo/getting-started/sql-editor/) or an SDK | SQL editor or application | Run SQL on the connected database. Run operating system commands in a terminal. |

The examples omit the prompt. In the interactive client, finish each SQL statement with a semicolon.
{{< dbms_version_status "changed" "v9.0.0" >}}
In 9.0, send [one SQL statement per execution request](/dbms/sql/syntax/#one-statement). `machsql` reads statements from a script and sends them to the server one at a time.

### Connect from the client {#connect-from-the-client}

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS
```

`-s` sets the server address, uppercase `-P` the port, and `-u` the account. Lowercase `-p` supplies the password. Omit it to be prompted. `127.0.0.1` means the machine running the command. For a remote server, specify its address. For Cluster Edition, specify the Broker address.

To run an existing SQL file, pass its **path on the client computer** to `-f`.

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -f file.sql
```

The initial administrator on a fresh practice installation is `SYS` with password `MANAGER`. Use your assigned account for actual connections. See [machsql options](/dbms/reference/command-line-tools/machsql/) for account and authentication settings.

### Check the server on its host {#check-the-server-on-its-host}

As the service account, confirm `MACHBASE_HOME` points to the intended instance before running the command.

```bash
machadmin -e
```

A running server reports its PID. This does not verify remote access. To test the connection path, see [Verify installation](/dbms/operations/install/validation-checklist/).

## Check the connection and current time {#check-the-connection-and-current-time}

Run the following SQL at `Mach>`. Check the build and edition, then use statements appropriate for that version.

```sql
SELECT BINARY_SIGNATURE, EDITION FROM V$VERSION;
```

{{< dbms_since "v8.7.0" >}} In Standard Edition, check which logical database is selected.

```sql
SELECT CURRENT_DATABASE();
```

{{< dbms_since >}} Check connectivity with a table-free query. It returns 1.

```sql
SELECT 1;
```

{{< dbms_since "v9.0.0" >}} Compare the current date, local time, and current timestamp.

```sql
SELECT CURRENT_DATE, LOCALTIME, CURRENT_TIMESTAMP;
```

## SQL to Run in machsql {#sql-to-run-in-machsql}

### Built-in command {#built-in-command}

| Task | Input | What to check |
|---|---|---|
| List tables | `SHOW TABLES;` | Check for a name conflict before starting the exercise. |
| Columns and types | `DESC DBMS_GS_QUICK;` | Run before removing the quick-start table. |
| License | `SHOW LICENSE;` | License type and dates |
| Disconnect | `EXIT;` | Return to the terminal. The server keeps running. |

### Common SQL patterns {#common-sql-patterns}

Replace `table_name`, `n`, and `...` with actual names and values. To run a complete example, see the [10-minute quick start](/dbms/getting-started/quick-start/).

| Task | SQL pattern |
|---|---|
| Create a TAG table | `CREATE TAG TABLE table_name (name VARCHAR(n) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE);` |
| Create a LOG table | `CREATE LOG TABLE table_name (...);` |
| Create a TRANSACTION table | `CREATE TRANSACTION TABLE table_name (...);` |
| Insert data | `INSERT INTO table_name VALUES (...);` |
| Query matching data | `SELECT ... FROM table_name WHERE ...;` |
| Sort query results | `SELECT ... FROM table_name ORDER BY ...;` |
| Drop a practice table and its data | `DROP TABLE table_name;` |

{{< dbms_version_status "changed" "v8.7.0" >}}
The default table type changed from LOG in 8.5 to TRANSACTION in 8.7.0. TRANSACTION is available in Standard Edition. Specify the type explicitly for scripts that run on several versions. See [DDL syntax](/dbms/sql/syntax/ddl-syntax/#table-types).

Check the active database and table owner before running `DROP TABLE`. Delete only tables you created for this exercise.
