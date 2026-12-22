---
type: dbms
title: "LIST STAGE · List and combine files"
weight: 40
toc: true
description: "Find files with LIST STAGE and page through them with PREFIX, AFTER and LIMIT. Try six files with JDBC."
nextstep: files/stage/privileges
---

{{< dbms_since "v9.0.0" >}} Standard Edition

`LIST STAGE` returns **one row per file** in a shared location. A CSV with three measurements
occupies one row in the list. Pass its relative path to `READ()` to see the measurements.

**First time here?** Use LIST_LAB for the listing exercise. If you already have the two sensor CSVs, skip to [PLC_DATA](#pages).

{{< dbms-path "Open a listed file" "SHOW STAGES" "LIST STAGE" "Pick RELATIVE_PATH" "Query with READ" >}}

[Syntax and options](/dbms/sql/syntax/stage-syntax/#list) · [Sample directory](#list-lab) ·
[Next page](#next-page) · [Read multiple files](#combine)

## Try a directory with nested files {#list-lab}

This exercise is independent of `PLC_DATA`. Have the administrator extract
[list-lab.zip](/assets/dbms/stage/list-lab.zip) into an empty `/data/list-lab` directory on the
**database server**. Register the directory that directly contains `logs-old.csv`. The server process
needs directory access and file read permissions.

```text
/data/list-lab/
├── empty/
├── logs-old.csv
├── logs/
│   ├── part-01.csv
│   ├── part-02.csv
│   └── shift-b/
│       ├── part-01.csv
│       └── part-02.csv
└── ready.flag
```

As **SYS**, register a new name and grant READ to an existing ANALYST account. If you used another
directory, change only `LOCATION`.

```sql
CREATE STAGE LIST_LAB LOCATION '/data/list-lab';
GRANT READ ON STAGE LIST_LAB TO ANALYST;
```

Connect as **ANALYST** to the same logical database.
[Download the listing queries](/assets/dbms/stage/list-files.sql)

If `machsql -f` prints a success message without listing rows, use the [JDBC example](#jdbc-pages).
Keep each `LIST STAGE` statement on one line in the SQL file.

```sql
SHOW STAGES;
DESC STAGE SYS.LIST_LAB;
LIST STAGE SYS.LIST_LAB;
```

Check for `CAN_READ=1`. These are the path and size columns for all six rows. Modification times
depend on extraction. Local files have a NULL `VERSION`.

| RELATIVE_PATH | SIZE_BYTES |
|---|---:|
| `logs-old.csv` | 123 |
| `logs/part-01.csv` | 123 |
| `logs/part-02.csv` | 74 |
| `logs/shift-b/part-01.csv` | 123 |
| `logs/shift-b/part-02.csv` | 74 |
| `ready.flag` | 0 |

The empty directory `empty/` has no row. The zero-byte file `ready.flag` does. Two files are named
`part-01.csv`, so keep the directory components when you use the path.

## Match a directory or file name with PREFIX {#prefix}

```sql
LIST STAGE SYS.LIST_LAB PREFIX 'logs';
LIST STAGE SYS.LIST_LAB PREFIX 'logs/';
LIST STAGE SYS.LIST_LAB PREFIX 'logs/part-';
LIST STAGE SYS.LIST_LAB PREFIX 'logs/shift-b/';
```

| PREFIX | Rows | Paths selected |
|---|---:|---|
| `'logs'` | 5 | `logs-old.csv` and four files under `logs/` |
| `'logs/'` | 4 | Includes the nested `shift-b/` directory’s files |
| `'logs/part-'` | 2 | The two `part-` files directly under `logs/` |
| `'logs/shift-b/'` | 2 | Only files under the shift B directory |
| `'part-'` | 0 | The match starts at the beginning of the path, before the file name |
| `'LOGS/'` | 0 | Different case |
| `'logs/*.csv'` | 0 | The asterisk is literal |

For an extension filter, list `PREFIX 'logs/'` and keep rows whose `RELATIVE_PATH` ends in `.csv` in
your client. To combine local file contents directly, use a [READ glob](#combine).

## Page through results with AFTER and LIMIT {#next-page}

List the five paths starting with `logs` two at a time. Omit `AFTER` on the first request. For each
subsequent request, use the **full RELATIVE_PATH from the last row of the previous page**.

```sql
LIST STAGE SYS.LIST_LAB PREFIX 'logs' LIMIT 2;

LIST STAGE SYS.LIST_LAB PREFIX 'logs' AFTER 'logs/part-01.csv' LIMIT 2;

LIST STAGE SYS.LIST_LAB PREFIX 'logs' AFTER 'logs/shift-b/part-01.csv' LIMIT 2;
```

| Page | RELATIVE_PATH in order | Next AFTER |
|---:|---|---|
| 1 | `logs-old.csv` → `logs/part-01.csv` | `'logs/part-01.csv'` |
| 2 | `logs/part-02.csv` → `logs/shift-b/part-01.csv` | `'logs/shift-b/part-01.csv'` |
| 3 | `logs/shift-b/part-02.csv` | Stop after this one-row page |

- Keep the same `PREFIX`. The path in `AFTER` is excluded. Omit `@SYS.LIST_LAB/` from the cursor.
- Stop when fewer than `LIMIT` rows return. If the page is full, request another page. Four files at two per page produce 2, 2, then 0 rows.
- Each statement lists the files available at that time. A new path that sorts before the last cursor can be missed. Use a completed batch directory or reconcile from the beginning.

`AFTER` is a sort boundary. It need not name an existing file. This query returns just `logs/part-02.csv`.

```sql
LIST STAGE SYS.LIST_LAB AFTER 'logs/part-01a.csv' LIMIT 1;
```

### Use the last path in a JDBC loop {#jdbc-pages}

[Download ListStage.java](/assets/dbms/stage/ListStage.java) to read two rows per page. The example
saves the last relative path and closes the `ResultSet` before issuing the next statement. It doubles
any single quotes in the path for the SQL string literal.

Follow the [JDBC setup](/dbms/connect/jdbc/#first-query) to set `MACH_HOST`, `MACH_PORT`, `MACH_USER`
and `MACHBASE_PASSWORD`. Connect as ANALYST in `MACHBASEDB`. For a different database, adjust the
connection URL. Run these commands on Linux or macOS.

```bash
javac -cp "$MACHBASE_HOME/lib/machbase.jar" ListStage.java
java -cp ".:$MACHBASE_HOME/lib/machbase.jar" ListStage
```

```text
logs-old.csv  123
logs/part-01.csv  123
logs/part-02.csv  74
logs/shift-b/part-01.csv  123
logs/shift-b/part-02.csv  74
```

## Open a file from the list {#open-file}

```sql
LIST STAGE SYS.LIST_LAB PREFIX 'logs/shift-b/part-02.csv';
SELECT NAME, VALUE
FROM READ('@SYS.LIST_LAB/logs/shift-b/part-02.csv', 'header=true')
ORDER BY NAME;
```

The first statement lists one file. The second returns two rows, M1 at 25.0 and M2 at 27.0. Even a
complete file name in `PREFIX` can match a longer path ending in `.bak`. Compare the whole path to
select exactly one file.

When finished, **SYS** can run `DROP STAGE SYS.LIST_LAB;` to remove this registration. Extracted
files remain. The following examples use `PLC_DATA` and `REPORTS` from the first tutorial.

## List one file at a time in PLC_DATA {#pages}

Add [part-02.csv](/assets/dbms/stage/part-02.csv) to the `PLC_DATA` directory from the
[first exercise](/dbms/files/stage/quick-start/). The first file has three rows and the second has
two. Run the queries as ANALYST against that same directory.

```sql
LIST STAGE SYS.PLC_DATA PREFIX 'part-' LIMIT 1;
LIST STAGE SYS.PLC_DATA PREFIX 'part-' AFTER 'part-01.csv' LIMIT 1;
```

| Page | RELATIVE_PATH | SIZE_BYTES |
|---:|---|---:|
| 1 | part-01.csv | 123 |
| 2 | part-02.csv | 74 |

Sizes assume the original LF line endings. `LIST` returns relative paths in order without reading
file contents. `LAST_MODIFIED` is the modification time. `VERSION` is populated when the storage
provider supplies it.

- `PREFIX` matches the beginning of a path. Do not add `*`.
- Set `AFTER` to the last relative path on the previous page. The next page excludes that entry.
- `LIMIT` defaults to 1,000 and accepts 1 to 10,000.

## Combine rows from one stage {#combine}

```sql
SELECT NAME, COUNT(*) AS N, SUM(VALUE) AS TOTAL
FROM READ('@SYS.PLC_DATA/part-01.csv',
          '@SYS.PLC_DATA/part-02.csv',
          'header=true', 'type.VALUE=DOUBLE')
GROUP BY NAME ORDER BY NAME;
```

| NAME | N | TOTAL |
|---|---:|---:|
| M1 | 3 | 69.0 |
| M2 | 2 | 52.0 |

You can also specify both paths in `sources=`. For a local directory, a glob selects every matching
file. Each query returns 5 when only the sample files match.

```sql
SELECT COUNT(*) FROM READ(
    'sources=@SYS.PLC_DATA/part-01.csv,@SYS.PLC_DATA/part-02.csv',
    'header=true');

SELECT COUNT(*) FROM READ('@SYS.PLC_DATA/part-*.csv', 'header=true');
```

If a path contains `=`, use `source=` to distinguish it from an option. This example assumes another
copy of the first file in a `day=2026-12-20` subdirectory.

```sql
SELECT * FROM READ('source=@SYS.PLC_DATA/day=2026-12-20/part-01.csv',
                   'header=true') LIMIT 5;
```

A single input list rejects duplicate files, different stages and a mix of stage and direct paths.
Check [formats, column layouts and compression](/dbms/files/read/multiple-files/) as well.

## Compare values across stages {#join}

Compare the averages in the [first report](/dbms/files/stage/quick-start/#export) with new readings.
You need READ on both stages. Open each file with its own `READ()` and join on the sensor name.

```sql
SELECT P.NAME, P.VALUE, R.AVG_VALUE, P.VALUE - R.AVG_VALUE AS DELTA
FROM READ('@SYS.PLC_DATA/part-02.csv',
          'header=true', 'type.VALUE=DOUBLE') P
JOIN READ('@SYS.REPORTS/avg.parquet') R ON P.NAME = R.NAME
ORDER BY P.NAME;
```

| NAME | VALUE | AVG_VALUE | DELTA |
|---|---:|---:|---:|
| M1 | 25.0 | 22.0 | 3.0 |
| M2 | 27.0 | 25.0 | 2.0 |
