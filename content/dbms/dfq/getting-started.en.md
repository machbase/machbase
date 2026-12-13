---
type: docs
title: '12.1 Getting Started'
weight: 10
toc: true
aliases:
  - /dbms-8.9/dfq/getting-started/
---

{{< dbms_since "v8.9.0" >}}

DFQ (Direct File Query) queries files with SQL without loading them into the DB.
Use `READ()` in DBMS 8.9 Standard Edition. File paths are resolved on **the DB server**, not on the
client. Downloading datasets and decoding media are the client's job.

## 1. Preparing the Exercise Files

Download [the sample bundle](/assets/dbms-8.9/dfq/samples.zip) onto the DB server.
Unpack it into a dedicated directory the server administrator can read. The /srv/dfq below is an
example path.

```bash
mkdir -p /srv/dfq
unzip samples.zip -d /srv/dfq
```

Use a dedicated directory that holds no existing files of the same names. Without the privileges,
use another path prepared by your administrator and replace every /srv/dfq in the SQL. The ZIP holds
small sensor files and a separate LeRobot learning dataset. The corrupted inputs bad.* are for the
error examples.

| Sensor input | Value |
|---|---|
| id | 1~5 |
| v | id×10 |
| label | sensor-1~sensor-5 |
| day | 2026-11-01 |
| pose.x / items | Nested structures in JSON and Parquet |

[The code that generates the sensor files](/assets/dbms-8.9/dfq/generate_samples.py) is provided as
well.
Running it requires NumPy, PyArrow, h5py, and mcap. **A server that queries the provided files with
READ does not need these Python packages.** The LeRobot dataset is included separately in the ZIP
and is not the output of this generator.

## 2. Connection and Privileges

```bash
export DFQ_HOST=127.0.0.1 DFQ_PORT=5656 DFQ_USER=SYS
read -rsp 'DB 비밀번호: ' DFQ_PASSWORD
export DFQ_PASSWORD
printf '\n'
machsql -s "$DFQ_HOST" -P "$DFQ_PORT" -u "$DFQ_USER" -p "$DFQ_PASSWORD"
```

An ordinary user must be granted directory READ privileges by SYS. The server process also needs OS
read permission. See [Privileges and Operations](../operations/).

## 3. Querying a File

```sql
SELECT id,v FROM READ('/srv/dfq/sensor.csv') ORDER BY id;
SELECT COUNT(*) AS N,SUM(v) AS TOTAL FROM READ('/srv/dfq/sensor.csv');
```

The first result is 5 rows, from (1,10) to (5,50). The aggregates are N=5 and TOTAL=150.

```sql
SELECT * FROM '/srv/dfq/sensor.csv' LIMIT 3;
DESC '/srv/dfq/sensor.csv';
```

A quoted file name is resolved as a file when no table or view of the same name exists. A SELECT
privilege error on an existing relation is never bypassed by reading a file. To specify options or
to select a file explicitly, use READ. An unquoted name is the name of an existing relation.

## 4. Next Steps

- When you do not know the input's structure, start from [DESC and exploration](../inspect/).
- Find the task and option combination in [the per-format detail](../formats/).
- Run a SQL file with `machsql ... -f csv.sql`. Keep the error examples separate from the working
  SQL.
- The exercises create no DB tables. Keep the provided files as long as you need them and clean up
  only the files made for the exercise.

To start with a local file URI, or with HTTP(S), FTP(S), TFTP, or S3 files, see the exercises in
[Reading Local URIs and Remote Files](../remote-read/).

## DFE · COPY

Use COPY to save a SELECT result as one local file, S3 object or HTTPS upload.

[13.1 Getting started](/dbms/dfe/getting-started/)
