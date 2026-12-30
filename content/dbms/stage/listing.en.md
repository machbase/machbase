---
type: dbms
title: "Working with file listings"
weight: 40
toc: true
description: Browse folders, filter names, page, sort and aggregate with SELECT and READ.
nextstep: stage/privileges
aliases:
  - /dbms/files/stage/listing/
---

{{< dbms_since "v9.0.0" >}} Standard Edition

## 1. Explore a location and open a file {#overview}

To find yesterday’s CSV, open the folder, pick a file and read its measurements.
**A directory returns a listing. A file returns data.** A CSV with three measurements occupies one
row in the listing.

{{< dbms-path "Browse a stage" "SHOW STAGES" "Open a folder" "Pick RELATIVE_PATH" "Read the values" >}}

## 2. Choose a path and result {#choose}

| Goal | FROM |
|---|---|
| Immediate files and folders | `'@~/'` |
| Files at all depths | `READ('@~/', 'stage.recursive=true', 'stage.pattern=*')` |
| File contents | `READ('@~/part-01.csv', 'header=true')` |

[Migrate earlier listing syntax](/dbms/reference/support-scope-constraints/compatibility-version/#stage-global) · [Sensor files](#pages)

## 3. Try a directory with nested files {#list-lab}

[SELECT examples](/assets/dbms/stage/select-stage.sql) ·
[JDBC browser](/assets/dbms/stage/BrowseStage.java) · [Try it here](#explorer)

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

## 4. Find files and page through them {#list-command}

### Match the start of a path {#prefix}

Run the [listing SQL](/assets/dbms/stage/list-files.sql) as ANALYST. `LIKE 'logs%'` finds five files including `logs-old.csv`. Use `LIKE 'logs/%'` for just the four under `logs/`.

### Resume after the last path {#next-page}

```sql
SELECT RELATIVE_PATH, SIZE_BYTES
FROM READ('@SYS.LIST_LAB/', 'stage.recursive=true')
WHERE ENTRY_TYPE = 'FILE' AND RELATIVE_PATH LIKE 'logs%'
ORDER BY RELATIVE_PATH LIMIT 2;

SELECT RELATIVE_PATH, SIZE_BYTES
FROM READ('@SYS.LIST_LAB/', 'stage.recursive=true')
WHERE ENTRY_TYPE = 'FILE' AND RELATIVE_PATH LIKE 'logs%'
  AND RELATIVE_PATH > 'logs/part-01.csv'
ORDER BY RELATIVE_PATH LIMIT 2;
```

| Page | RELATIVE_PATH |
|---|---|
| 1 | `logs-old.csv`, `logs/part-01.csv` |
| 2 | `logs/part-02.csv`, `logs/shift-b/part-01.csv` |
| 3 | `logs/shift-b/part-02.csv` |

Use the last path after `>` each time. Omitting LIMIT returns all matches. Changes to the directory can change later pages. Narrow the folder first on large stores.

### JDBC {#jdbc-pages}

[ListStage.java](/assets/dbms/stage/ListStage.java) · [JDBC](/dbms/connect/jdbc/#first-query)

`MACH_USER=ANALYST`, `MACHBASE_PASSWORD`, `MACH_HOST`, `MACH_PORT`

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

## 5. Browse folders with SELECT {#browse}

Run the examples as ANALYST. To use a script, download
[select-stage.sql](/assets/dbms/stage/select-stage.sql) and run the following command. Adjust the
host and port for your practice database and set the password in the shell environment.

```bash
machsql -s 127.0.0.1 -P 5656 -u ANALYST -p "$MACHBASE_PASSWORD" -f select-stage.sql
```

```sql
SELECT RELATIVE_PATH, ENTRY_TYPE, SIZE_BYTES
FROM '@SYS.LIST_LAB'
ORDER BY ENTRY_TYPE, RELATIVE_PATH;
```

| RELATIVE_PATH | ENTRY_TYPE | SIZE_BYTES |
|---|---|---:|
| `empty/` | DIRECTORY | NULL |
| `logs/` | DIRECTORY | NULL |
| `logs-old.csv` | FILE | 123 |
| `ready.flag` | FILE | 0 |

The root shows two directories and two files. Empty directories have NULL size and empty files have zero bytes.

```sql
SELECT RELATIVE_PATH, ENTRY_TYPE, SIZE_BYTES
FROM '@SYS.LIST_LAB/logs/'
ORDER BY ENTRY_TYPE, RELATIVE_PATH;
```

| RELATIVE_PATH | ENTRY_TYPE | SIZE_BYTES |
|---|---|---:|
| `logs/shift-b/` | DIRECTORY | NULL |
| `logs/part-01.csv` | FILE | 123 |
| `logs/part-02.csv` | FILE | 74 |

**The trailing `/` is optional for the root and required for a subdirectory.** `RELATIVE_PATH`
always starts at the stage root. To open the first row, append `logs/shift-b/` directly to
`@SYS.LIST_LAB/`. Do not repeat `logs/`.

```sql
SELECT * FROM '@SYS.LIST_LAB/logs/shift-b/' ORDER BY RELATIVE_PATH;
SELECT * FROM READ('@SYS.LIST_LAB/logs/shift-b/') ORDER BY RELATIVE_PATH;
```

Both queries list two files. A table or view with the quoted name takes precedence in `FROM '…'`.
Use `READ()` to explicitly select the stage. An unqualified `'@LIST_LAB'` refers to the current
user’s stage.

### Try the file browser {#explorer}

Open `logs/`, enable recursion and select `*.csv`. Four files remain. Select a file to preview its
contents and copy the SQL. This simulation uses the sample ZIP data in your browser without
connecting to a database.

The browser simulates the same sample tree at each location. Change STAGE to update both listing and preview SQL. Prepare the sample tree at the chosen location before running the SQL.

{{< dbms-lab "stage" "LIST_LAB file browser" >}}

## 6. Check result columns with DESC {#describe}

```sql
DESC STAGE SYS.LIST_LAB;
DESC '@SYS.LIST_LAB';
DESC '@SYS.LIST_LAB/logs/';
DESC '@SYS.LIST_LAB/logs/part-01.csv';
```

The first statement describes the registration and access rights. The middle two describe the
listing below. The last describes the CSV columns `NAME`, `TIME` and `VALUE`. A directory `DESC`
does not enumerate storage. Run `SELECT` to verify access.

| Column | Type | Meaning |
|---|---|---|
| `RELATIVE_PATH` | VARCHAR(4096) | Root-relative path. Directory paths end in `/`. |
| `ENTRY_TYPE` | VARCHAR(9) | `FILE` or `DIRECTORY` |
| `SIZE_BYTES` | LONG | File size in bytes. DESC displays INT64. |
| `LAST_MODIFIED` | DATETIME | Last modification time |
| `VERSION` | VARCHAR(4096) | Storage version, such as S3 VersionId or ETag |

Directories have NULL size, modification time and version. Unavailable file attributes are also NULL.

## 7. Search subdirectories and match file names {#recursive}

Use the two options with a single stage root or directory. The default is `stage.recursive=false`
with no pattern filter. See
[allowed values and errors](/dbms/sql/syntax/stage-syntax/#directory-options).

```sql
SELECT RELATIVE_PATH, SIZE_BYTES
FROM READ('@SYS.LIST_LAB/logs/', 'stage.recursive=true', 'stage.pattern=*.csv')
ORDER BY RELATIVE_PATH;
```

`stage.recursive` controls depth. `stage.pattern` matches the entire final file name and excludes
directory rows. Compare these results for `logs/`.

| `stage.recursive` | `stage.pattern` | Files | Directories | Total |
|---|---|---:|---:|---:|
| `false` | Omitted | 2 | 1 | 3 |
| `false` | `*` | 2 | 0 | 2 |
| `false` | `*.csv` | 2 | 0 | 2 |
| `true` | Omitted | 4 | 1 | 5 |
| `true` | `*` | 4 | 0 | 4 |
| `true` | `*.csv` | 4 | 0 | 4 |

Recursive listing from the root returns nine rows, three directories and six files.
`stage.pattern=*` keeps all six files. `stage.pattern=*.csv` excludes `ready.flag` and returns five.

### Choose a pattern {#patterns}

| Option | File name match |
|---|---|
| `stage.pattern=part-01.csv` | Exact name. Recursion finds both paths with this name. |
| `stage.pattern=part-*` | Zero or more bytes after `part-` |
| `stage.pattern=part-??.csv` | Exactly two bytes between `part-` and `.csv` |
| `stage.pattern=part-[0-9][0-9].csv` | Two digits |
| `stage.pattern=*.[cC][sS][vV]` | Any case combination of the CSV extension |
| `stage.pattern=[!0-9]*` | First byte outside the digit range. `[^0-9]*` also works. |

Matching is case-sensitive. Each `?` or bracket expression matches **one byte**. A single `?` cannot
match a multibyte UTF-8 character. Put the directory in the first argument and leave `/` out of the
pattern.

## 8. Filter, sort and aggregate {#queries}

### Show directories only {#folders}

```sql
SELECT RELATIVE_PATH FROM '@SYS.LIST_LAB'
WHERE ENTRY_TYPE = 'DIRECTORY' ORDER BY RELATIVE_PATH;
```

`empty/`, `logs/`

### Find CSV and TXT files by path {#like}

```sql
SELECT RELATIVE_PATH, SIZE_BYTES
FROM READ('@SYS.LIST_LAB/', 'stage.recursive=true')
WHERE ENTRY_TYPE = 'FILE'
  AND (RELATIVE_PATH LIKE 'logs/shift-b/%.csv'
       OR RELATIVE_PATH LIKE 'logs/shift-b/%.txt')
ORDER BY RELATIVE_PATH;
```

Two CSV files match. SQL `LIKE` applies `%` and `_` to the root-relative path. Use `stage.pattern`
to find the same file name in different directories.

### Find empty, large or recently modified files {#sort-files}

```sql
SELECT RELATIVE_PATH FROM '@SYS.LIST_LAB/'
WHERE ENTRY_TYPE = 'FILE' AND SIZE_BYTES = 0;

SELECT RELATIVE_PATH, SIZE_BYTES
FROM READ('@SYS.LIST_LAB/', 'stage.recursive=true', 'stage.pattern=*')
WHERE SIZE_BYTES >= 1048576
ORDER BY SIZE_BYTES DESC, RELATIVE_PATH LIMIT 20;

SELECT RELATIVE_PATH, LAST_MODIFIED
FROM READ('@SYS.LIST_LAB/', 'stage.recursive=true', 'stage.pattern=*.csv')
ORDER BY LAST_MODIFIED DESC, RELATIVE_PATH LIMIT 3;
```

The first query finds `ready.flag`. No sample file reaches 1 MiB, so the second returns zero rows.
Try `SIZE_BYTES >= 100` to see three 123-byte files. The last query returns three recent CSV files
and breaks timestamp ties by path.

### Count files and sum their sizes {#totals}

```sql
SELECT COUNT(*) AS FILE_COUNT, SUM(SIZE_BYTES) AS TOTAL_BYTES
FROM READ('@SYS.LIST_LAB/', 'stage.recursive=true', 'stage.pattern=*.csv');

SELECT CASE WHEN RELATIVE_PATH LIKE '%.csv' THEN 'csv'
            WHEN RELATIVE_PATH LIKE '%.flag' THEN 'flag'
            ELSE 'other' END AS EXT,
       COUNT(*) AS FILE_COUNT, SUM(SIZE_BYTES) AS TOTAL_BYTES
FROM READ('@SYS.LIST_LAB/', 'stage.recursive=true', 'stage.pattern=*')
GROUP BY EXT ORDER BY EXT;
```

The first query counts five CSV files totaling 517 bytes. The second groups the two sample
extensions. If your listing includes directories, add `WHERE ENTRY_TYPE='FILE'` to count files only.

| EXT | FILE_COUNT | TOTAL_BYTES |
|---|---:|---:|
| csv | 5 | 517 |
| flag | 1 | 0 |

### Match paths in two listings {#compare}

```sql
SELECT A.RELATIVE_PATH
FROM READ('@SYS.LIST_LAB/', 'stage.recursive=true', 'stage.pattern=*.csv') A
JOIN READ('@SYS.LIST_LAB/logs/') B
  ON A.RELATIVE_PATH = B.RELATIVE_PATH
ORDER BY A.RELATIVE_PATH;
```

This returns the two CSV paths directly under `logs/` that also occur in the recursive listing.
Across stages, identical paths alone do not establish identical contents.

### Display two rows per page {#offset}

```sql
SELECT * FROM '@SYS.LIST_LAB/' ORDER BY ENTRY_TYPE, RELATIVE_PATH LIMIT 2 OFFSET 0;
SELECT * FROM '@SYS.LIST_LAB/' ORDER BY ENTRY_TYPE, RELATIVE_PATH LIMIT 2 OFFSET 2;
```

The first page contains `empty/` and `logs/`. The second contains `logs-old.csv` and `ready.flag`.
For a 50-row screen, use `LIMIT 51 OFFSET 0` to check for another page. Display 50 rows and start
the next request at `OFFSET 50`. Changes between queries can cause duplicates or gaps.

### Navigate folders and preview files with JDBC {#browse-jdbc}

[BrowseStage.java](/assets/dbms/stage/BrowseStage.java) runs a SELECT each time you open a folder.
Use the [JDBC settings above](#jdbc-pages) and run it before dropping LIST_LAB.

```bash
javac -cp "$MACHBASE_HOME/lib/machbase.jar" BrowseStage.java
java -cp ".:$MACHBASE_HOME/lib/machbase.jar" BrowseStage
```

- Enter `2` on the first page to open `logs/`. Press `n` for the next page and choose `1` to preview `logs/part-02.csv` with M1 at 25.0 and M2 at 27.0.
- Use `p` to go back a page, `u` to go up a folder and `q` to quit. Changing folders resets `OFFSET` to 0.

## 9. File names or file contents? {#contents}

```sql
SELECT * FROM READ('@SYS.LIST_LAB/logs/', 'stage.pattern=*.csv')
ORDER BY RELATIVE_PATH;

SELECT * FROM READ('@SYS.LIST_LAB/logs/*.csv', 'header=true')
ORDER BY NAME, TIME LIMIT 10;
```

The first statement lists **two files** directly under `logs/`. The second reads
**five measurements** from those two CSV files using a local glob. The position of `*.csv` changes
what you get.

| Goal | Form |
|---|---|
| Inspect targets inside a file | [`mode=list`](/dbms/files/read/inspect/) |
| List a folder | `READ('@SYS.LIST_LAB/logs/')` |
| Read a [LeRobot dataset](/dbms/files/read/formats/lerobot/) | `READ('@SYS.MYSTAGE/robot/', 'format=lerobot')` |
| Read [Parquet rows on S3](/dbms/stage/storage/#s3) | `READ('@SYS.LAKE/2026/12/', 'format=parquet', 'source.mode=prefix')` |

The last two examples require separate datasets. If you relied on automatic LeRobot detection for a
stage path ending in `/`, add `format=lerobot`.

### Open a file from the list {#open-file}

```sql
SELECT RELATIVE_PATH FROM '@SYS.LIST_LAB/logs/shift-b/'
WHERE RELATIVE_PATH = 'logs/shift-b/part-02.csv';
SELECT NAME, VALUE
FROM READ('@SYS.LIST_LAB/logs/shift-b/part-02.csv', 'header=true')
ORDER BY NAME;
```

The first query matches one file. The second returns M1 at 25.0 and M2 at 27.0.

When finished, **SYS** can run `DROP STAGE SYS.LIST_LAB;` to remove this registration. Extracted
files remain. The following examples use `PLC_DATA` and `REPORTS` from the first tutorial.

## 10. Work with data from multiple files {#pages}

Add [part-02.csv](/assets/dbms/stage/part-02.csv) to the `PLC_DATA` directory from the
[External exercise](/dbms/stage/quick-start/). The first file has three rows and the second has
two. Run the queries as ANALYST against that same directory.

```sql
SELECT RELATIVE_PATH, SIZE_BYTES FROM '@SYS.PLC_DATA/'
WHERE ENTRY_TYPE = 'FILE' AND RELATIVE_PATH LIKE 'part-%'
ORDER BY RELATIVE_PATH LIMIT 1;
SELECT RELATIVE_PATH, SIZE_BYTES FROM '@SYS.PLC_DATA/'
WHERE ENTRY_TYPE = 'FILE' AND RELATIVE_PATH LIKE 'part-%'
  AND RELATIVE_PATH > 'part-01.csv'
ORDER BY RELATIVE_PATH LIMIT 1;
```

| Page | RELATIVE_PATH | SIZE_BYTES |
|---:|---|---:|
| 1 | part-01.csv | 123 |
| 2 | part-02.csv | 74 |

### Combine rows from one stage {#combine}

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

### Compare values across stages {#join}

Compare the averages in the [first report](/dbms/stage/quick-start/#export) with new readings.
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

## 11. Diagnose missing entries and permission errors {#listing-errors}

| Symptom | What to check |
|---|---|
| Cannot open the location | Check owner and `CAN_READ` in `SHOW STAGES`, the requested path and access for the server account. |
| Missing local entries | Inaccessible children are skipped in aggregates too. Check access by specifying the path directly. |
| Path error | Symbolic links are not followed. Remove paths such as `../` that leave the registered root. |
| S3 listing and download differ | Check permissions to list keys and read individual objects separately. |
| HTTP(S), FTP(S), TFTP | Listing is unsupported. Specify a known file path. |
| Invalid options | Check values, duplicates and incompatible data options in the [option rules](/dbms/sql/syntax/stage-syntax/#directory-options). |

SELECT holds the listing in memory for one execution. A small `LIMIT` does not reduce enumeration or
S3 requests proportionally. Start at the narrowest directory that covers the files you need.
