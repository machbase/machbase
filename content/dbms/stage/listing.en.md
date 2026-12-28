---
type: dbms
title: "Working with file listings"
weight: 40
toc: true
description: "Use LIST STAGE, SELECT and READ to browse folders, find files and sum their sizes."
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

## 2. Choose a listing method {#choose}

| Task | [LIST STAGE](#list-command) | [SELECT FROM](#browse) | [SELECT FROM READ](#recursive) |
|---|---|---|---|
| Default scope | Files at all depths | One level | One level |
| Directory rows | Excluded | Included | Included unless a pattern is set |
| Columns | Four | Select from five | Select from five |
| Match paths or names | `PREFIX` | `WHERE`, `LIKE` | `stage.pattern`, `WHERE`, `LIKE` |
| Subfolders | Always included | Open each folder | `stage.recursive=true` |
| Sorting, aggregation, joins | Path order only, no aggregation or joins | Yes | Yes |
| Pagination | `AFTER` and `LIMIT` | `LIMIT` and `OFFSET` | `LIMIT` and `OFFSET` |
| Rows per request | Default 1,000, maximum 10,000 | No LIST-specific cap | No LIST-specific cap |

Use `LIST STAGE` to scan files in path order, `SELECT` to browse one level at a time and `READ()` to
find CSVs across folders. Continue the [sensor exercise](#pages) or compare all three methods using
LIST_LAB below.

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

## 4. List files at all depths with LIST STAGE {#list-command}

```text
LIST STAGE [owner.]name [PREFIX 'prefix'] [AFTER 'relative_path'] [LIMIT n];
```

Use the stage name without `@` or quotes. The following statements show available stages, one
definition and its files. [Syntax diagrams and options](/dbms/sql/syntax/stage-syntax/#list)

Connect as **ANALYST** to the same logical database.
[Download the listing queries](/assets/dbms/stage/list-files.sql)

If `machsql -f` prints only a success message for `LIST STAGE`,
[use JDBC to see the same listing](#jdbc-pages). Keep each LIST statement on one line in a script.
To display folders and files in `machsql`, run the [SELECT in section 5](#browse).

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

### Match a directory or file name with PREFIX {#prefix}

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

To filter extensions on the server, use [stage.pattern](#patterns). The asterisk is literal in
`PREFIX` and a wildcard in `stage.pattern`.

### Page through results with AFTER and LIMIT {#next-page}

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

#### Use the last path in a JDBC loop {#jdbc-pages}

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

`LIST STAGE` showed six files. Here the root contains two directories and two files. The size of the
empty directory `empty/` is NULL. The empty file `ready.flag` has size 0. Opening `empty/` returns
no rows.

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

## 10. Work with data from multiple files {#pages}

Add [part-02.csv](/assets/dbms/stage/part-02.csv) to the `PLC_DATA` directory from the
[first exercise](/dbms/stage/quick-start/). The first file has three rows and the second has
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
| Some local entries are missing | SELECT skips inaccessible child files and directories, including in aggregates. Direct access fails. LIST STAGE can fail as a whole. |
| Path error | Symbolic links are not followed. Remove paths such as `../` that leave the registered root. |
| S3 listing and download differ | Check permissions to list keys and read individual objects separately. |
| HTTP(S), FTP(S), TFTP | Listing is unsupported. Specify a known file path. |
| Invalid options | Check values, duplicates and incompatible data options in the [option rules](/dbms/sql/syntax/stage-syntax/#directory-options). |

SELECT holds the listing in memory for one execution. A small `LIMIT` does not reduce enumeration or
S3 requests proportionally. Start at the narrowest directory that covers the files you need.
