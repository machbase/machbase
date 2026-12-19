---
type: dbms
title: Export and read back your first CSV
weight: 10
toc: true
description: Verify the saved file, then compare counts and averages for readings that include both NULL and zero.
nextstep: files/export/local
aliases:
  - /dbms/dfe/getting-started/
  - /dbms-9.0/dfe/getting-started/
---

{{< dbms_since "v9.0.0" >}}

Write one row to `/srv/export/hello.csv` on the DB server and read it back. This first exercise
needs no source file. To try other formats, prepare both downloads below.

| Download | Extracted contents | When to use it |
|---|---|---|
| [Sample CSV](/assets/dbms-9.0/dfe/samples.zip) | `samples/mixed.csv`, `samples/events.csv` | Compare NULL with zero and aggregate by device |
| [SQL and Python exercises](/assets/dbms-9.0/dfe/sql-examples.zip) | `sql/`, `python/`, `requirements.txt` | Run SQL in batches, check all 8 formats, and inspect sensor arrays |

## Prepare a directory on the server {#prepare-export}

On a Linux server, extract both ZIP archives into **the same empty directory** and run these commands
from there. `/srv/export` must be a new directory. If you cannot create it, replace `/srv/export`
in every example with a directory prepared by your administrator. On Windows, use an [absolute path](/dbms/files/export/local/)
that includes the drive letter.

```bash
mkdir /srv/export && cp samples/*.csv /srv/export/
```

The operating system account that runs the database server needs read and write access. Ordinary
DB users also need [READ and COPY privileges](/dbms/files/export/operations/) on the directory.
For connection steps, see [query a file with machsql](/dbms/files/read/getting-started/).

> Follow the statements on this page or run the SQL script. Both create the same files.
> Running both in sequence raises `DESTINATION_EXISTS`.

The sensor array exercise needs no input CSV. Download just the SQL and Python examples from [Export and restore numeric arrays](/dbms/files/export/#array-lab)
and start in a separate empty directory.

## Save and read back one row {#save-and-read-back-one-row}

```sql
COPY (SELECT CAST(4659 AS LONG) AS id)
TO FILE '/srv/export/hello.csv' FORMAT CSV;

SELECT id FROM READ('/srv/export/hello.csv',
                    'format=csv', 'header=true', 'type.id=LONG');
```

machsql prints `1 row(s) saved.` and the query returns 4659. Repeating COPY with the same path
raises `DESTINATION_EXISTS`. Choose a new file name.

## Check mixed.csv {#check-mixed-csv}

Verify that a format conversion preserves the difference between **a missing value and an actual zero**.
In `mixed.csv` the second reading is missing and the fourth is zero.

```csv
id,v
1,10
2,NULL
3,20
4,0
```

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG');
```

| Result column | Value | Calculation |
|---|---:|---|
| `rows_total` | 4 | `COUNT(*)` counts all four rows. |
| `rows_valid` | 3 | `COUNT(v)` counts the three non-NULL values. |
| `sum_v` | 30 | 10 + 20 + 0 |
| `avg_v` | 10 | 30 ÷ 3 |

Compare the same four figures after each export. If zero is mistakenly treated as missing, the
sum stays at 30 but the divisor drops to 2, giving a mean of 15.

## Run the complete exercise {#run-the-complete-exercise}

Choose a script from `sql/` in the [download bundle](/assets/dbms-9.0/dfe/sql-examples.zip). If
you changed the default paths, update the script too. To run 01–05 in order, start with a dedicated
database and a directory containing none of the local output files.

| File | Task | Check before running |
|---|---|---|
| 01~02 | Save one row as CSV and the top 2 rows as TSV | `hello.csv` and `top2.tsv` must not already exist. |
| 03~04 | Export 8 formats and convert files | Parquet and HDF5 support, plus `mixed.csv` |
| 05 | Aggregate by device and extract tags | Use a DB with no objects named `dfe_events` or `dfe_sensor`. |
| 06~07 | S3 and HTTPS PUT | Set the actual upload URL. Run while `dfe_events` still exists. |
| 08~09 | Grant and revoke privileges and reproduce errors | Run only the statements you need, one at a time. |
| 10~13 | Export and restore complete arrays and check errors | See the [separate array exercise](/dbms/files/export/#array-lab). |

[01-quickstart.sql](/assets/dbms-9.0/dfe/sql/01-quickstart.sql) · [Local files and file URIs](/dbms/files/export/local/)
· [Output format guides](/dbms/files/export/formats/) · [Convert files with DFQ and DFE](/dbms/files/export/conversion/)
· [Export table data and analysis results](/dbms/files/export/table-export/)
