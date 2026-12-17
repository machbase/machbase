---
type: docs
title: '13.1 Getting started'
weight: 10
toc: true
aliases:
  - /dbms-9.0/dfe/getting-started/
---

{{< dbms_since "v9.0.0" >}}

[Sample CSV files](/assets/dbms-9.0/dfe/samples.zip) · [SQL and Python examples](/assets/dbms-9.0/dfe/sql-examples.zip)

Unpack both archives on the DB server. From the extracted directory, run the following as the
server account with permission to create an empty exercise directory. Adapt the absolute paths on
Windows.

```bash
mkdir /srv/export && cp samples/*.csv /srv/export/
```

Use a fresh directory for each run. A regular DB user needs READ and COPY on the directory. See [13.11 Privileges and operations](../operations/)

The sensor array lab uses only the [SQL and Python examples](../#array-lab). Start in a separate
empty directory without the CSV samples.

## Save and read one row

```sql
COPY (SELECT CAST(4659 AS LONG) AS id)
TO FILE '/srv/export/hello.csv' FORMAT CSV;

SELECT id FROM READ('/srv/export/hello.csv',
                    'format=csv', 'header=true', 'type.id=LONG');
```

machsql prints `1 row(s) saved.` and the query returns 4659. Repeating COPY with the same path
raises `DESTINATION_EXISTS`. Choose a new file name.

## Check mixed.csv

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

Expect **4, 3, 30, 10**. COUNT(v) and AVG(v) skip NULL but include zero. Use these four numbers to
check every output format.

## Run the complete exercise

In a fresh test database, run SQL files 01–05 in order instead of repeating the inline examples.
File 05 creates `dfe_events` and `dfe_sensor`. Edit remote targets in 06–07 before use. Run only
selected statements in 08 (SYS privileges) and 09 (expected errors).

[01-quickstart.sql](/assets/dbms-9.0/dfe/sql/01-quickstart.sql) · [13.3 Local files and file URIs](../local/) · [13.4 Output formats](../formats/) · [13.8 Converting files with DFQ and DFE](../conversion/) · [13.9 Exporting table data and aggregates](../table-export/)
