---
type: dbms
title: "machsql"
description: "Run SQL from a terminal and save results to a file. Identify built-in client commands and SQL statements that run on the server."
nextstep: getting-started/quick-start
weight: 20
toc: true
aliases:
  - /dbms-9.0/reference/command-line-tools/machsql/
---

{{< dbms_since >}}

## Connect for the first time {#connect-for-the-first-time}

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS
```

In the installation example, the server and client run on the same computer. For a remote connection, specify the server address. In Cluster, use the Broker’s SQL address. `-P` sets the port and `-p` sets the password. Omit the password option to enter it at the prompt. The initial practice account is `SYS` and its initial password is `MANAGER`.

At the `Mach>` prompt, run the following SQL to verify the server.

```sql
SELECT BINARY_SIGNATURE, EDITION FROM V$VERSION;
```

Expect one row with the server build and edition. Close the connection with `EXIT;`. For a hands-on introduction from table creation to querying, see the [10-minute SQL exercise](/dbms/getting-started/quick-start/).

| Task | Quick links |
|---|---|
| Run scripts, save results and set the time zone | [Connection examples](#connection-examples) |
| Use per-user certificates and keys | [Public key authentication](#key-auth) |
| Specify the logical database to connect to | [Select a database](#selecting-a-logical-database) |
| Inspect current tables and columns | [Built-in commands](#machsql-built-in-commands) |
| Inspect file contents and load syntax | [Describe a file](#dfq-file-descriptions-and-help), [Load help](#load-help) |

Keep real passwords out of the command history. For maintenance scripts, use an authentication method consistent with your credential storage policy.

## Options {#options}

```bash
machsql -h
```

| Short Option | Long Option | Default | Description |
|----------|---------|--------|------|
| `-s` | `--server` | 127.0.0.1 | Server IP address |
| `-P` | `--port` | 5656 | Server port |
| `-u` | `--user` | SYS | Username |
| `-p` | `--password` | MANAGER in the initial example | Database password. If omitted, the tool prompts for it. |
| `-K` | `--auth-key-file` | - | Private key file for public key authentication (8.5+) |
| | `--auth-sig-scheme` | - | Authentication signature scheme, one of `ECDSA`, `RSA_PKCS1_V15` or `RSA_PSS` (8.5+) |
| `-f` | `--script` | - | SQL script file to execute |
| `-o` | `--output` | - | Query result output file |
| `-r` | `--format` | csv | Output format, such as `csv` or `json` |
| `-z` | `--timezone` | - | Set the session time zone. Use a fixed offset such as `+0900` or `-1230`. In 9.0, names such as `UTC` and `Asia/Seoul` are also available. |
| `-n` | `--nls` | - | NLS settings |
| `-c` | `--connstr` | - | Additional connection parameter string (6.1+) |
| `-D` | `--database` | `MACHBASEDB` | Logical database to use immediately after connection (8.7.0 Standard) |
| `-i` | `--silent` | - | Run without the copyright banner |
| `-v` | `--verbose` | - | Verbose output |
| `-x` | `--testing` | - | Run in test mode |
| `-h` | `--help` | - | Display options |

## Connection examples {#connection-examples}

Choose either the short or the long options. The examples that include a password are for isolated practice environments with initial settings.

```bash
machsql -s 127.0.0.1 -u SYS -p MANAGER
machsql --server=localhost --user=SYS --password=MANAGER
```

Specify both the server address and port.

```bash
machsql -s 192.168.1.10 -P 5656 -u SYS -p MANAGER
```

The SQL script path is on the computer running `machsql`. Review any commands in the file that modify or delete data before running it.

```bash
machsql -s 127.0.0.1 -u SYS -p MANAGER -f create_tables.sql
```

These examples connect with different time zones. Run one command at a time.

```bash
machsql -s 127.0.0.1 -u SYS -p MANAGER -z +0900
machsql -s 127.0.0.1 -u SYS -p MANAGER -z -1230
```

Save the results of `query.sql` to `result.csv` on the client. If the output file already exists, choose a different name to avoid overwriting it.

```bash
machsql -s 127.0.0.1 -u SYS -p MANAGER -o result.csv -f query.sql
```

## Public key authentication (Machbase 8.5+) {#key-auth}

Users who have registered a public key on the server can authenticate with the corresponding private key. Give `-K` the path to the private key readable only on the client. See [Register an AUTH KEY](/dbms/operations/security/authentication-auth-key/) for setup steps.

This example uses an ECDSA key.

```bash
machsql -s 127.0.0.1 -u app_user \
    -K /opt/machbase/keys/app_user_ecdsa.pem \
    --auth-sig-scheme=ECDSA
```

This example uses RSA-PSS.

```bash
machsql -s 127.0.0.1 -u app_user \
    -K /opt/machbase/keys/app_user_rsa.pem \
    --auth-sig-scheme=RSA_PSS
```

The table lists supported keys and default signature schemes.

| Algorithm | Key Parameters | Default Signature Scheme |
|---------|-----------|--------------|
| ECDSA | P-256, P-384, P-521 | `ECDSA` |
| RSA | 2048, 3072, 4096 bits | `RSA_PKCS1_V15` |

## Additional connection parameters (6.1+) {#additional-connection-parameters-6-1}

Use `-c` to supply additional connection parameters.

```bash
machsql -s 127.0.0.1 -u SYS -p MANAGER -P 5656 \
    -c 'ALTERNATIVE_SERVERS=192.168.0.147:9209;CONNECTION_TIMEOUT=10'
```

You can also use an environment variable.

```bash
export MACHBASE_CONNECTION_STRING="ALTERNATIVE_SERVERS=192.168.0.148:8888;CONNECTION_TIMEOUT=3"
machsql -s 127.0.0.1 -u SYS -p MANAGER
```

The `-c` option takes precedence over the environment variable.

## Selecting a logical database {#selecting-a-logical-database}

{{< dbms_since "v8.7.0" >}}

In Standard Edition, use `-D` or `--database` to specify the logical database to use immediately after connecting.

```bash
machsql -s 127.0.0.1 -u app_a -D factory_a
machsql -s 127.0.0.1 -u app_a --database=factory_a
```

In a connection string passed with `-c`, specify `DATABASE=factory_a` or its compatibility alias `DBNAME=factory_a`. The server rejects the connection if `-D` and the connection string specify different databases. Use one setting, or use the same value in both. After connecting, run the following SQL to verify the actual database. This example should select `factory_a`.

```sql
SELECT CURRENT_DATABASE();
SHOW CURRENT DATABASE;
```

## machsql built-in commands {#machsql-built-in-commands}

End each command at `Mach>` with a semicolon. To get the same information in SQL from a driver such as JDBC, query the [system catalog](/dbms/reference/system-catalog/).

| Command | Description |
|------|------|
| `SHOW TABLES` | List all tables |
| `SHOW TABLE table_name` | Display column and index information for a table |
| `SHOW INDEXES` | List all indexes |
| `SHOW INDEX index_name` | Display a specific index |
| `SHOW INDEXGAP` | Display the GAP for index builds. |
| `SHOW LSM` | Display LSM index build information |
| `SHOW TABLESPACES` | List all tablespaces |
| `SHOW TABLESPACE name` | Display a specific tablespace |
| `SHOW STORAGE` | Display disk usage per table |
| `SHOW STATEMENTS` | List queries registered on the server |
| `SHOW USERS` | List users |
| `SHOW LICENSE` | Display license information |
| `SHOW DATABASES` | List active/mounted databases |
| `SHOW CURRENT DATABASE` | Display the current session database |
| `SHOW LAST ROWID` | Display the ROWID of the most recent successful single-row INSERT |
| `SHOW LASTID` | Same as `SHOW LAST ROWID` |
| `EXIT` | Close the current SQL connection and return to the terminal. |

### PUT {#put}

{{< dbms_since "v9.0.0" >}} Standard Edition

Copy one local file to a writable stage. PUT requires WRITE and READ WRITE mode. `@~` refers to the connected user’s personal stage.

```text
PUT <local_file> <stage_file>;
HELP PUT;
PUT ./sensor.csv @~/sensor.csv;
PUT 'C:\My Data\readings.csv' '@~/windows.csv';
PUT 'today''s data.csv' '@~/today data.csv';
PUT file:///home/user/my%20data.csv @~/linux.csv;
```

### GET {#get}

{{< dbms_since "v9.0.0" >}} Standard Edition

Copy one file from a stage to the PC with READ. Create a writable parent folder first. Choose examples for your system.

```text
GET <stage_file> <local_file>;
HELP GET;
GET @~/sensor.csv ./sensor-copy.csv;
GET '@~/windows.csv' 'C:\My Data\result.csv';
GET @~/linux.csv file:///home/user/download.csv;
```

### Where paths resolve {#transfer-paths}

- Use relative or absolute OS paths or absolute file:// URIs on the machsql computer. Relative paths start in its working directory. %20 decodes to a space in URIs only.
- Quote paths containing spaces and double embedded single quotes. Specify both final names. Existing targets are preserved. Directory batches, wildcards and resuming are unsupported.
- Success prints a byte count. Use Ctrl+C to cancel. Applications use the [SDK](/dbms/connect/stage-transfer/). [38-byte round trip and -f](/dbms/stage/transfer/#roundtrip) · [Check completion](/dbms/stage/transfer-errors/#unknown)

### Checking the last INSERT's ROWID {#checking-the-last-insert-s-rowid}

{{< dbms_since "v8.7.0" >}}

In Standard Edition, you can check the ROWID immediately after a single `INSERT ... VALUES`. For an insert like `orders(item)`, all other required columns must have defaults or automatically generated numbers. In a new practice environment, create a separate table as shown below. If the name already exists, stop and choose a different name in both the CREATE and INSERT statements.

```sql
CREATE TRANSACTION TABLE cli_orders (
    id LONG PRIMARY KEY AUTO_INCREMENT,
    item VARCHAR(100)
);
```

Once creation succeeds, run these two statements in order at the same `Mach>` prompt. `SHOW LAST ROWID` is a built-in command that shows the latest result `machsql` received on the current connection.

```sql
INSERT INTO cli_orders(item) VALUES('pump');
SHOW LAST ROWID;
```

```text
Last ROWID : 2048
```

The value 2048 is an example. The actual ROWID varies by row. `SHOW LASTID` displays the same result. If no ROWID is available, expect `NULL`. The command does not substitute `0`. Do not reuse the previous value after a failed INSERT, a batch, Append, a loader operation, `INSERT ... SELECT`, UPSERT or reconnection. Commands other than INSERT, such as SELECT and COMMIT, preserve the last value.

The auto-incrementing `id` and the ROWID are distinct values. Once you have checked the query result, use `DROP TABLE cli_orders` only to remove the table you created for this exercise.

For per-table ROWID rules and SDK access, see [ROWID and INSERT Result IDs](/dbms/sql/rowid/).

## DESC and PRIMARY KEY metadata {#desc-and-primary-key-metadata}

If you have an `ACCOUNT` table, for example, run `DESC ACCOUNT;` to inspect its structure. After the column and index information, `DESC table_name` displays a `[ PRIMARY KEY ]` section with the primary key name, column names and key sequence. It covers declared primary keys on TRANSACTION, LOOKUP and VOLATILE tables and `NAME` on TAG tables. Ordinary LOG tables have no primary key row.

```sql
DESC ACCOUNT;
```

This output is separate from SELECT result column metadata. To check whether a SELECT result column is part of a primary key through an SDK, see [PRIMARY KEY Metadata Support](/dbms/connect/sdk-support-scope/#support-scope-sdk-primary-key-metadata).

## ARRAY display and DESC {#array-display-and-desc}

{{< dbms_since "v8.7.0" >}}

In Machbase DBMS 8.7.0, `DESC` displays ARRAY columns using canonical declarations such as `INT32[3]` and `DECIMAL(12,4)[2]`. Query results use `[value,null,value]`, where lowercase `null` represents an element NULL. If the entire column value is NULL, it appears as ordinary SQL `NULL`.

In an empty practice environment, create `SENSOR_ARRAY` once. If a table with this name already exists, choose a new practice name. Insert rows only after creation succeeds.

```sql
CREATE LOG TABLE sensor_array (id INTEGER, channels INT32[3]);
```

```sql
INSERT INTO sensor_array (id, channels)
VALUES (1, ARRAY_SPARSE(0 => 10, 2 => 30));

DESC sensor_array;
SELECT ID, CHANNELS, ARRAY_LENGTH(CHANNELS), CHANNELS[1]
  FROM SENSOR_ARRAY
 ORDER BY ID;
```

`CHANNELS[1]` is the second element. The array for ID 1 is `[10,null,30]`, its length is 3 and its second value is NULL. `DESC` is specific to `machsql`. To check only the data from an SDK, use the final SELECT. When you finish, use `DROP TABLE sensor_array` to drop only the table you created.

For ARRAY declarations, NULL distinctions, and expressions, see [Numeric ARRAY Types](/dbms/sql/types/array/).

## Named Bind Parameter {#named-bind-parameter}

{{< dbms_since "v8.7.0" >}}

SQL in a `machsql` `PREPARE` command can use `:name` markers. Assign values to `$1`, `$2` and subsequent variables in the order the markers occur in SQL, regardless of their names. This example uses a dedicated table, `CLI_BIND_SENSOR`, to avoid confusion with `SENSOR_DATA` from a previous exercise, which has different columns.

First create the practice table. If a table with this name already exists, check its columns and whether ID 900 is already present before proceeding.

```sql
CREATE LOG TABLE cli_bind_sensor (
    id INTEGER, name VARCHAR(64), value DOUBLE, parent_id INTEGER
);
```

Run this block at the `Mach>` prompt in `machsql`. The program handles assignments to variables such as `$1` and the `PREPARE CLEAN` command. When using a driver, bind parameters through the SDK.

```sql
PREPARE INSERT INTO CLI_BIND_SENSOR (ID, NAME, VALUE)
        VALUES (:id, :name, :value);
$1 := 900;
$2 := 'machsql-client';
$3 := 72.125000;
EXECUTE;
PREPARE CLEAN;
```

Assign a value to each occurrence even when a name is repeated.

```sql
PREPARE SELECT ID, NAME
        FROM CLI_BIND_SENSOR
        WHERE ID = :id OR PARENT_ID = :id;
$1 := 900;
$2 := 900;
EXECUTE;
PREPARE CLEAN;
```

If you ran each block once on an empty table, expect one row with `900` and `machsql-client`. After the exercise, use `DROP TABLE cli_bind_sensor` to drop only the table you created here.

For marker naming syntax and occurrence ordering, see [Named Bind Parameter Syntax](/dbms/sql/syntax/named-bind-parameter-syntax/).

## Examples {#examples}

Open the SQL console in an **operating system terminal**.

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS
```

**At the `Mach>` prompt**, list the tables. If `sensor_data` is present, inspect its structure.

```sql
SHOW TABLES;
SHOW TABLE sensor_data;
EXIT;
```

**In the terminal**, run the query in `report.sql` and save the results as CSV. `-i` hides the startup banner. Check that the file was created and verify the row count returned.

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -f report.sql -o report_output.csv -i
```

## DFQ file descriptions and help {#dfq-file-descriptions-and-help}

{{< dbms_since "v9.0.0" >}}

```sql
DESC '/srv/dfq/sensor.csv';
DESC '/srv/dfq/sensor.h5';
HELP READ;
HELP READ PARQUET;
HELP READ SQL;
```

DESC opens the file on the server and shows its structure, columns and a sample query. If a relation with the same name exists, DESC describes the relation first. For files with multiple internal targets, inspect the list and select one with a READ option such as dataset, array or target. HELP displays static help built into machsql without opening the file. See [Explore a file](/dbms/files/read/inspect/) and [READ syntax](/dbms/sql/syntax/read-syntax/).

## Displaying and exporting large ARRAYs {#displaying-and-exporting-large-arrays}

{{< dbms_since "v9.0.0" >}}

DESC shows the element type and declared upper bound. If an ARRAY exceeds the display width, you may see `...`. Save the SELECT in a SQL file and run `machsql -f export_samples.sql -o samples.csv -i` to write every element to CSV. To reload FLOAT or DOUBLE values while preserving NaN, ±Inf, NULL elements and negative zero, prepare the same ARRAY schema for [machloader](/dbms/reference/command-line-tools/machloader/#array-columns). In `machloader -i -I`, lowercase `-i` selects import and uppercase `-I` reduces progress output. Tables containing ARRAY columns use the INSERT path.

## Boolean output {#boolean-output}

{{< dbms_since "v9.0.0" >}}

BOOLEAN and logical expressions display true, false or NULL. Distinguish these from the integers 0 and 1. Each SQL statement in a script is sent as an individual request.

[Statement execution](/dbms/sql/syntax/#one-statement)

CSV output represents NULL as an empty field. Compare TIME with server-formatted text to check precision.

```sql
SELECT CURRENT_DATE AS d, LOCALTIME AS tm, TRUE AS b, NOW() AS ts
FETCH FIRST ROW ONLY;
SELECT LOCALTIME(9) AS clock_value,
       CAST(LOCALTIME(9) AS VARCHAR(18)) AS clock_text;
```

## Load help {#load-help}

{{< dbms_since "v9.0.0" >}}

Run `machsql --help` in a terminal to see program options. After connecting, use the statements below at `Mach>` to look up SQL syntax.

```sql
HELP VALIDATE;
HELP COPY;
HELP INSERT SELECT;
HELP READ CSV;
```

[VALIDATE](/dbms/sql/syntax/validate/) · [COPY](/dbms/sql/syntax/copy-syntax/)

## 9.0 Standard · BACKUP {#unified-backup}

[BACKUP TABLE](/dbms/sql/syntax/backup-restore-mount-syntax/#rail-backup-table) · [SHOW BACKUP](/dbms/sql/syntax/backup-restore-mount-syntax/#show-backup) · [VERIFY / DROP / RECLAIM](/dbms/sql/syntax/backup-restore-mount-syntax/#manage-backup) · [MOUNT TABLE](/dbms/sql/syntax/backup-restore-mount-syntax/#mount-table) · [BACKUP POLICY](/dbms/sql/syntax/backup-restore-mount-syntax/#policy)

[First backup](/dbms/backup/first/) · [Scope selection](/dbms/backup/scope/) · [Schedules](/dbms/backup/policy/)

```text
HELP BACKUP DATABASE;
HELP MOUNT TABLE;
HELP SHOW BACKUP;
HELP CREATE BACKUP POLICY;
```
