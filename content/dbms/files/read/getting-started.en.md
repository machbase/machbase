---
type: dbms
title: Run your first CSV query
weight: 10
toc: true
description: Read five rows from a CSV on the database server and verify that the readings add up to 150.
nextstep: files/read/inspect
aliases:
  - /dbms/dfq/getting-started/
  - /dbms-9.0/dfq/getting-started/
---

{{< dbms_since "v9.0.0" >}}

If you have a shared name such as `@SYS.PLC_DATA`, try [reading from a stage](/dbms/files/stage/quick-start/#read). This exercise uses a direct server path.

This example uses two places to run commands. Even when they are on the same computer, keep track
of the **file path on the database server** and **where you run the client**.

{{< dbms-path "How a CSV is read" "Analyst’s machsql" "READ on DB server" "Server’s sensor.csv" "Return 5 rows" >}}

| What to prepare | Where to run |
|---|---|
| Extract the ZIP and check that `sensor.csv` exists and is readable. | Database server |
| Connect and run SQL with `machsql` | Server or analyst’s computer |
| Plot results and decode images after retrieval | Analysis application |

This exercise uses Machbase 9.0 Standard Edition and creates no tables or views. Start after completing [installation and connection](/dbms/getting-started/).

## 1. Prepare the sample files {#1-prepare-the-sample-files}

Download the [sample bundle](/assets/dbms/en/9.0/dfq/samples.zip) to the database server. Extract
it into an empty directory readable by the **account running the server**. These Linux examples
use `/srv/dfq`.

```bash
mkdir -p /srv/dfq
unzip samples.zip -d /srv/dfq
```

If you lack access, use another directory provided by your administrator and replace every occurrence
of `/srv/dfq` in the SQL. The next step reads `/srv/dfq/sensor.csv`. The ZIP contains small sensor
files and a separate LeRobot training dataset. The `bad.*` files are for error examples.

| Sensor input | Value |
|---|---|
| id | 1~5 |
| v | id×10 |
| label | sensor-1~sensor-5 |
| day | 2026-11-01 |
| pose.x / items | Nested structures in JSON and Parquet |

Download the [sensor file generator](/assets/dbms-9.0/dfq/generate_samples.py) if you want to recreate
the samples. Running it requires NumPy, PyArrow, h5py and mcap. **A server that queries the supplied files with READ does not need these Python packages.**
The ZIP includes the LeRobot dataset separately. The generator does not produce it.

## 2. Connection and privileges {#2-connection-and-privileges}

The following example connects to a local practice database from Bash. From a different computer,
replace `127.0.0.1` with the database server address and check the port and practice account. `SYS`
is an administrator account. If you use a regular account, obtain [directory read access](/dbms/files/read/operations/) first.

```bash
export DFQ_HOST=127.0.0.1 DFQ_PORT=5656 DFQ_USER=SYS
read -rsp 'Database password: ' DFQ_PASSWORD
export DFQ_PASSWORD
printf '\n'
machsql -s "$DFQ_HOST" -P "$DFQ_PORT" -u "$DFQ_USER" -p "$DFQ_PASSWORD"
```

Paste one SQL statement at a time at the `Mach>` prompt. If the connection fails, start with [server and connection checks](/dbms/troubleshooting/server-connection/).

## 3. Query a file {#3-query-a-file}

```sql
SELECT id,v FROM READ('/srv/dfq/sensor.csv') ORDER BY id;
SELECT COUNT(*) AS N,SUM(v) AS TOTAL FROM READ('/srv/dfq/sensor.csv');
```

Use the first query to check that the IDs appear in order from 1 through 5. Use the second to check
the totals.

| ID | 1 | 2 | 3 | 4 | 5 | Aggregate |
|---|---:|---:|---:|---:|---:|---|
| v | 10 | 20 | 30 | 40 | 50 | `N=5`, `TOTAL=150` |

### Check a file by name {#check-a-file-by-name}

The first statement below shows just the first three rows. The second describes the file structure.

```sql
SELECT * FROM '/srv/dfq/sensor.csv' LIMIT 3;
DESC '/srv/dfq/sensor.csv';
```

A quoted filename resolves to a file when no table or view of the same name exists. If you lack
SELECT access to an existing relation, the query fails before trying to access the file. Use READ
to supply options or explicitly select a file. An unquoted name identifies an existing relation.

## 4. Next steps {#4-next-steps}

- If the count differs, see [Find a missing row](/dbms/files/read/troubleshooting/#csv-rejected-row) to distinguish header handling, read errors and table loading problems.
- If the input structure is unfamiliar, start with [DESC and inspection](/dbms/files/read/inspect/).
- Find tasks and option combinations in the [format guides](/dbms/files/read/formats/).
- To run a script, extract the [SQL examples](/assets/dbms/dfq/sql-examples.zip) and add `-f csv/01.sql` to the end of the connection command. Keep intentional errors separate from the regular SQL examples.
- When you finish, run `exit;` to disconnect. Keep the files for the next exercises.

To start with a local file URI, or with HTTP(S), FTP(S), TFTP, or S3 files, see the exercises in
[Reading Local URIs and Remote Files](/dbms/files/read/remote-read/).

<a id="dfe--copy"></a>

## Save results to a file or load a table {#save-results-to-a-file-or-load-a-table}

To share the result with a colleague, [save it to a file and read it back](/dbms/files/export/getting-started/).
To query it repeatedly on the server, [validate and load the data](/dbms/ingestion/validate-load/).
