---
type: dbms
title: "First steps with a personal CSV"
weight: 1
toc: true
description: "Save 42 and read it back without preparing a table or a server directory."
nextstep: stage/transfer
---

{{< dbms_since "v9.0.0" >}} Standard Edition

Connect to Standard as a regular user. Use USER1 to follow the next exercise. The server manages `@~`, the personal space of the signed-in account.

## 1. Inspect the root {#check}

```sql
SELECT * FROM '@~/' ORDER BY RELATIVE_PATH;
```

A new space returns zero rows. Use a fresh test account if `part-01.csv` or `archive/` exists. Writing to an existing file fails to protect it.

## 2. Save and read one row {#read}

[10-personal.sql](/assets/dbms/stage/10-personal.sql)

```sql
COPY (SELECT CAST(42 AS LONG) AS ID)
TO FILE '@~/part-01.csv' FORMAT CSV;

SELECT ID FROM READ('@~/part-01.csv', 'header=true');
```

| ID |
|---:|
| 42 |

COPY includes a header in the CSV. With `header=true` the first line supplies column names. A folder path lists entries and a file path reads data.

[Move the file into archive](/dbms/stage/personal/) · [Convert CSV to Parquet](/dbms/files/#personal)

[Transfer local files with PUT and GET](/dbms/stage/transfer/)
