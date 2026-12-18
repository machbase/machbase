---
type: dbms-v2
toc: true
title: Query your first CSV without creating a table
weight: 34
description: Check the columns, numeric types, and filtered rows before loading data.
nextstep: ingestion/validate-load
---

{{< dbms_since "v9.0.0" >}} Use Standard Edition and a CSV file that the database server can read.

## 1. Prepare the file on the server {#1-prepare-the-file-on-the-server}

Download [the small CSV file](/assets/dbms-v2/start/sensor.csv) to a location the server can read. The path `/srv/dfq/sensor.csv` is on the **database server**. If the SQL client runs on another machine, the server cannot see the client’s Downloads folder. Check [read permissions](/dbms-v2/files/read/operations/#load-access) too.

```csv
id,v,label,day
1,10,sensor-1,2026-11-01
2,20,sensor-2,2026-11-01
3,30,sensor-3,2026-11-01
4,40,sensor-4,2026-11-01
5,50,sensor-5,2026-11-01
```

## 2. Select rows with values of 30 or higher {#2-select-rows-with-values-of-30-or-higher}

In [the SQL file](/assets/dbms-v2/start/first-file.sql), replace the example path with the actual file path.

```sql
SELECT id, v
FROM READ('/srv/dfq/sensor.csv',
          'format=csv', 'header=true',
          'type.id=LONG', 'type.v=LONG')
WHERE v >= 30
ORDER BY id;
```

| id | v |
|---:|---:|
| 3 | 30 |
| 4 | 40 |
| 5 | 50 |

`header=true` reads the first line as column names. `type.v=LONG` makes the comparison numeric. The query adds no rows to your database tables.

## Next steps {#next-steps}

| Goal | Next document |
|---|---|
| Keep querying files | [Multiple files and paths](/dbms-v2/files/read/multiple-files/) |
| Find and fix invalid records | [Validate before loading](/dbms-v2/ingestion/validate-load/) |
| Load a table | [COPY FROM FILE](/dbms-v2/sql/syntax/copy-syntax/#copy-from) |
| Save the results in another format | [Convert file formats](/dbms-v2/files/export/conversion/) |
