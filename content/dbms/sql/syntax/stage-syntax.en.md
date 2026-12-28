---
type: dbms
title: STAGE · Locations, permissions and files
weight: 234
toc: true
description: "Register, inspect, alter or drop a stage, list files and manage read and write privileges."
nextstep: sql/syntax/read-syntax
---

{{< dbms_since "v9.0.0" >}} Standard Edition

[LIST syntax](#list) · [PREFIX, AFTER and LIMIT](#list-options) · [Result columns](#list-columns) · [Listing errors](#list-errors)

Use an object name such as `SYS.PLC_DATA` in management statements. For file operations, use a
quoted string with `@` and a relative path, such as `'@SYS.PLC_DATA/part-01.csv'`. The
[sensor CSV tutorial](/dbms/stage/quick-start/) shows the sequence and results.

| Task | Statements | Who can run them |
|---|---|---|
| Register or change mode | [CREATE](#create) · [ALTER SET](#alter) | SYS |
| Manage a stage | [ALTER RENAME](#alter) · [DROP](#drop) · [GRANT](#grant) · [REVOKE](#revoke) | SYS or the owner |
| Inspect definitions | [SHOW](#show) · [DESC](#desc) | Limited to stages visible to the account |
| List files | [LIST](#list) | READ required |
| Change files and directories | [ALTER STAGE … FILE / DIRECTORY](#file-actions) | [Operation grants](/dbms/stage/privileges/#changes) |
| Browse and aggregate | [SELECT · DESC](#directory-select) · [READ options](#directory-options) | READ required |

Run examples individually. REPORTS and ANALYST refer to the output stage and user in the tutorial.
`REVOKE`, `ALTER` and `DROP` change existing settings.

## Names and paths {#notation}

Square brackets mark optional parts. Inside braces, choose one alternative separated by `|`. Omit the
brackets, braces and vertical bars in SQL.

| Where | Example | Interpretation |
|---|---|---|
| `DESC`, `LIST`, `ALTER`, `DROP`, `GRANT`, `REVOKE` | `SYS.PLC_DATA` | A stage owned by SYS in the current database |
| `PREFIX`, `AFTER` | `'logs/part-01.csv'` | Path relative to the root |
| `READ()`, `COPY`, `VALIDATE COPY` | `'@SYS.PLC_DATA/part-01.csv'` | Stage and file in a single string |

- Use unquoted stage and owner names. Use ASCII letters, digits, `_` and `$`. A name cannot start with a digit. Preserve case in file paths.
- For ANALYST, `LIST STAGE PLC_DATA` looks up ANALYST’s own stage even if SYS shared a stage of that name. Use `LIST STAGE SYS.PLC_DATA` to access the shared one.
- Creating, altering or dropping a stage and changing grants are DDL operations. Finish any open transaction first. DDL can implicitly commit earlier changes and is rejected with an active savepoint.

## CREATE STAGE {#create}

{{< sql_syntax name="create-stage" >}}

```text
CREATE STAGE [IF NOT EXISTS] [owner.]name
    LOCATION 'root'
    [PROFILE 'server-profile']
    [READ ONLY | READ WRITE]
    [COMMENT 'text'];
```

```sql
CREATE STAGE IF NOT EXISTS PLC_DATA
    LOCATION '/data/factory/plc'
    READ ONLY COMMENT 'PLC input';
```

| Clause | Meaning and default |
|---|---|---|
| `IF NOT EXISTS` | Keeps an existing stage with the same owner and name, including its grants |
| `[owner.]name` | Unquoted identifiers. Defaults to SYS ownership at creation |
| `LOCATION` | Required. Existing absolute directory, local file URI or remote base URL ending in `/` |
| `PROFILE` | Server profile required for S3. Keep credentials out of SQL |
| `READ ONLY` · `READ WRITE` | Read-only by default. Write support depends on [storage](/dbms/stage/storage/) |
| `COMMENT` | Optional description |

### What if I omit the mode? {#default-mode}

Both forms create the **same read-only stage**. Choose one in a fresh practice database.

```sql
CREATE STAGE PLC_DATA LOCATION '/data/factory/plc';
```

```sql
CREATE STAGE PLC_DATA LOCATION '/data/factory/plc' READ ONLY;
```

`READ ONLY` prevents everyone, including SYS and the owner, from creating files through this stage.
It leaves storage permissions unchanged. If a collector copies `/data/factory/plc/part-02.csv` using
its own permissions, you can read the new file without registering the stage again.

```sql
LIST STAGE SYS.PLC_DATA PREFIX 'part-02';
SELECT COUNT(*) FROM READ('@SYS.PLC_DATA/part-02.csv', 'header=true');
```

| Operation | Omitted or READ ONLY | READ WRITE |
|---|---|---|
| `LIST STAGE` · `READ()` | Requires READ | Requires READ |
| `VALIDATE COPY` · `COPY … FROM FILE` | Requires READ and target INSERT | Same |
| `COPY … TO FILE` | Blocked | WRITE permits new files only |
| `GRANT WRITE` | Rejected | SYS or the owner can grant it |

Grant the privileges in the table to ordinary users. Check
[storage support](/dbms/stage/storage/) as well. To separate input and output, register a
writable destination as SYS.

```sql
CREATE STAGE REPORTS LOCATION '/data/reports' READ WRITE;
```

Repeating CREATE with `IF NOT EXISTS` preserves the existing mode. Change it with [ALTER STAGE](#alter).

### Option order and length limits {#stage-limits}

Put `LOCATION` first, `PROFILE` before the access mode and `COMMENT` last. Each option can appear
only once. Limits are in bytes, so multibyte characters reduce the number of characters you can use.

| Item | Maximum bytes |
|---|---:|
| `LOCATION` · `PREFIX` · `AFTER` | 4,096 |
| `PROFILE` | 100 |
| `COMMENT` | 1,024 |

The server file system and storage provider can impose additional path limits.
[S3 profile example](/dbms/stage/storage/#s3)

## SHOW STAGES {#show}

{{< sql_syntax name="show-stages" >}}

```sql
SHOW STAGES;
```

Returns `OWNER_NAME`, `NAME`, `PROVIDER`, `ACCESS_MODE`, `CAN_READ`, `CAN_WRITE` and `COMMENT`. For
the enabled flag, check [M$SYS_STAGES](/dbms/reference/system-catalog/meta/#stages).

If names repeat, check `OWNER_NAME` and `NAME` together. These are selected columns for ANALYST after
the [tutorial grants](/dbms/stage/quick-start/#register).

| OWNER_NAME | NAME | ACCESS_MODE | CAN_READ | CAN_WRITE |
|---|---|---|---:|---:|
| SYS | PLC_DATA | READ ONLY | 1 | 0 |
| SYS | REPORTS | READ WRITE | 1 | 1 |

Query `M$SYS_STAGES` to filter by owner or sort the result.

```sql
SELECT NAME, ENABLED, CAN_READ, CAN_WRITE
FROM M$SYS_STAGES
WHERE OWNER_NAME = 'SYS'
ORDER BY NAME;
```

## DESC STAGE {#desc}

{{< sql_syntax name="desc-stage" >}}

```text
DESC STAGE [owner.]name;
```

```sql
DESC STAGE SYS.PLC_DATA;
```

Adds `STAGE_ID`, `LOCATION`, `PROFILE`, `CREATED_TIME` and `MODIFIED_TIME` to the SHOW columns.
Omitting the owner only looks up stages owned by the current user.

SYS sees `/data/factory/plc` under `LOCATION`. A grantee such as ANALYST can have a NULL location and
still read when `CAN_READ=1`. A `CAN_WRITE` value of 1 indicates database permission. Check storage
access and whether the destination already exists too.

## LIST STAGE {#list}

{{< sql_syntax name="list-stage" >}}

[Browse and filter with SELECT](#directory-select) · [Compare methods](/dbms/stage/listing/#choose)

List **relative paths and file metadata** in one stage without reading file contents. `SHOW STAGES`
lists locations, `DESC STAGE` describes a location, and `LIST STAGE` lists its files.

```text
LIST STAGE [owner.]name
    [PREFIX 'prefix']
    [AFTER 'relative_path']
    [LIMIT n];
```

[Try a directory with six files](/dbms/stage/listing/#list-lab) ·
[See the next page](/dbms/stage/listing/#next-page)

### Arguments and evaluation order {#list-options}

| Argument | Default | How to specify it |
|---|---|---|
| `owner.` | Current user | Qualify the stage with the owner and a dot. |
| `name` | Required | Omit `@`, quotes and file paths. |
| `PREFIX` | All paths | Keep paths starting with this string. |
| `AFTER` | Start at the beginning | Keep paths strictly greater than this relative path in sort order. |
| `LIMIT` | 1,000 | Use an unquoted integer literal from 1 to 10,000. |

{{< dbms-path "Result selection" "Match PREFIX" "Exclude through AFTER" "Sort by relative path" "Return up to LIMIT" >}}

Specify each option at most once, in the order shown. Earlier options can be omitted. `LIMIT` counts
files. Even with all options omitted, you need a [second page](/dbms/stage/listing/#next-page)
for more than 1,000 files.

### Common combinations {#list-examples}

Prepare [LIST_LAB](/dbms/stage/listing/#list-lab) first. The examples return all six files, the
first two, the four under `logs/`, one after the given path, and the two shift B files, respectively.

```sql
LIST STAGE SYS.LIST_LAB;
LIST STAGE SYS.LIST_LAB LIMIT 2;
LIST STAGE SYS.LIST_LAB PREFIX 'logs/';
LIST STAGE SYS.LIST_LAB AFTER 'logs-old.csv' LIMIT 1;
LIST STAGE SYS.LIST_LAB PREFIX 'logs/' AFTER 'logs/part-02.csv' LIMIT 2;
```

`PREFIX 'logs'` also selects `logs-old.csv`. Append `/` to restrict the match to a directory and its
descendants. Sorting compares path strings, so pad sequence numbers as in `part-02` and `part-10`.

### Result columns {#list-columns}

| Column | SQL type | Meaning |
|---|---|---|
| `RELATIVE_PATH` | VARCHAR | Path without the registered root. Use it for the next `AFTER` or a file query. |
| `SIZE_BYTES` | LONG | File size in bytes. An empty file has size 0. |
| `LAST_MODIFIED` | DATETIME | Last modification time of the file or object |
| `VERSION` | VARCHAR | NULL locally. For S3, VersionId if available, otherwise ETag or NULL. |

### Storage and privileges {#list-access}

- Listing requires `READ`. A user with only `WRITE` can create files but cannot list them. Users with read access can list a `READ ONLY` stage.
- For server directories, `file://` and mounted NAS, the listing includes regular files. Empty directories have no row.
- [S3](/dbms/stage/storage/#s3) can grant object reads and listing separately. For `LOCATION` set to `s3://factory-data/production/`, use `PREFIX '2026/12/'` without repeating `production/`.
- HTTP(S), FTP(S) and TFTP do not support `LIST`. Use [READ with a known path](/dbms/stage/storage/#remote).

### Troubleshoot a listing {#list-errors}

If `machsql -f` does not display the rows,
[list all pages with JDBC](/dbms/stage/listing/#jdbc-pages).

| Symptom | Check |
|---|---|
| Zero rows | Check for an empty location, prefix case or a cursor at the end. Retry without filters. |
| `PREFIX '*.csv'` | `*` and `%` are literal. Filter extensions in the client. |
| `INVALID_OPTION` | Use `logs/` in place of `/logs/`. Avoid empty components, `.`, `..` and backslashes. |
| `ACCESS_DENIED` | Check owner, enabled state, READ, storage access and symbolic links. |
| Syntax error | Remove `@`. Check clause order and the LIMIT range. `WHERE`, `LIKE`, `ORDER BY` and `OFFSET` are unsupported. |

### Continue the PLC_DATA tutorial {#list-plc}

```sql
LIST STAGE SYS.PLC_DATA PREFIX 'part-' AFTER 'part-01.csv' LIMIT 100;
```

Returns up to 100 relative paths in order, starting with the given `PREFIX` and strictly after the
`AFTER` path. See [supported storage](/dbms/stage/storage/) and
[pagination](/dbms/stage/listing/#pages).

## Query a listing with SELECT and DESC {#directory-select}

[Listing tutorial](/dbms/stage/listing/#browse) ·
[File browser](/dbms/stage/listing/#explorer) ·
[Sorting and aggregation](/dbms/stage/listing/#queries)

`LIST STAGE` returns descendant files in path order. To include directories or sort by size or time,
use the following forms with regular SELECT clauses such as WHERE, GROUP BY, JOIN, ORDER BY, LIMIT
and OFFSET.

```text
DESC '@[owner.]name[/]';
DESC '@[owner.]name/directory/';
SELECT columns FROM '@[owner.]name/directory/';
SELECT columns FROM READ('@[owner.]name/directory/'
    [, 'stage.recursive=true'] [, 'stage.pattern=pattern']);
```

```sql
DESC '@SYS.LIST_LAB/logs/';
SELECT RELATIVE_PATH, ENTRY_TYPE, SIZE_BYTES
FROM '@SYS.LIST_LAB/logs/'
WHERE ENTRY_TYPE = 'FILE'
ORDER BY SIZE_BYTES DESC, RELATIVE_PATH;
```

The root accepts `'@SYS.LIST_LAB'` and `'@SYS.LIST_LAB/'`. End a subdirectory with `/`. A file
argument to `DESC` describes the file’s columns. Use `READ()` if the quoted name also identifies a
table or view.

[Five columns and NULLs](/dbms/stage/listing/#describe) ·
[SQL pagination](/dbms/stage/listing/#offset) ·
[Listings and contents](/dbms/stage/listing/#contents)

### Directory options for READ {#directory-options}

| Option | Default | Accepted values and behavior |
|---|---|---|
| `stage.recursive` | `false` | Lowercase `true` for all depths or `false` for one level |
| `stage.pattern` | No filter | A nonempty [file name pattern](/dbms/stage/listing/#patterns). Returns matching files only. |

```sql
SELECT RELATIVE_PATH FROM READ('@SYS.LIST_LAB/logs/',
    'stage.recursive=true', 'stage.pattern=*.csv')
ORDER BY RELATIVE_PATH;
```

| Invalid input | Correction |
|---|---|---|
| `stage.recursive=1`, `stage.recursive=yes` | Use only `true` or `false` |
| `stage.pattern=` | Omit the option or use `stage.pattern=*` for files only |
| `stage.pattern=logs/*.csv` | Put `logs/` in the first argument and use `*.csv` for the pattern |
| Repeated option, multiple paths or a file | Use one stage root or directory and one string per option, once only |
| Mixed with `format`, `header`, `mode` or `source.mode` | List entries first and read a selected file in a separate statement |

The 10,000-row LIST cap does not apply to SELECT. The listing is held in memory during execution.
Check [scope and permissions](/dbms/stage/listing/#listing-errors) for large locations.

## GRANT ON STAGE {#grant}

{{< sql_syntax name="grant-stage" >}}

```text
GRANT {READ | WRITE | READ, WRITE | WRITE, READ}
    ON STAGE [owner.]name TO user;
```

```sql
GRANT READ ON STAGE SYS.PLC_DATA TO ANALYST;
GRANT READ, WRITE ON STAGE SYS.REPORTS TO ANALYST;
```

REPORTS must be in `READ WRITE` mode. A `READ ONLY` stage rejects the entire grant if it includes
WRITE. [Compare modes and grants](/dbms/stage/privileges/#pause)

`READ WRITE` is the stage mode. To grant both privileges, **include a comma** in `READ, WRITE` or
`WRITE, READ`. Repeating a privilege or using `GRANT COPY ON STAGE` causes a syntax error.

> **Deletion risk.** With `WRITE` alone, a user who knows a file path can delete it. `ROLLBACK` cannot undo file changes.

The statement below retains existing READ grants.

```sql
GRANT WRITE ON STAGE SYS.REPORTS TO ANALYST;
```

## REVOKE ON STAGE {#revoke}

{{< sql_syntax name="revoke-stage" >}}

```text
REVOKE {READ | WRITE | READ, WRITE | WRITE, READ}
    ON STAGE [owner.]name FROM user;
```

```sql
REVOKE WRITE ON STAGE SYS.REPORTS FROM ANALYST;
```

ANALYST keeps the READ grant. The change takes effect on the next execution or file open.

To revoke both privileges, use this statement instead of the single revocation above. Review
[explicit grants](/dbms/reference/system-catalog/meta/#stage-grants) afterwards. Direct path and URI
privileges remain intact.

```sql
REVOKE READ, WRITE ON STAGE SYS.REPORTS FROM ANALYST;
```

## ALTER STAGE {#alter}

{{< sql_syntax name="alter-stage" >}}

```text
ALTER STAGE [owner.]name SET {READ ONLY | READ WRITE};
ALTER STAGE [owner.]name RENAME TO new_name;
```

```sql
ALTER STAGE SYS.REPORTS SET READ ONLY;
ALTER STAGE SYS.REPORTS RENAME TO OLD_REPORTS;
```

Use just the new name after `RENAME TO`. To change the location or profile,
[switch to a new stage](/dbms/stage/manage/#move).

### Resume writes {#resume}

Use the new name after a rename. Here SYS reopens the stage for writes and checks the mode.

```sql
ALTER STAGE SYS.OLD_REPORTS SET READ WRITE;
DESC STAGE SYS.OLD_REPORTS;
```

- `SET READ ONLY` retains WRITE grants. When writes resume, only users who still have write access can create files. Transfers already in progress may finish.
- `RENAME TO` preserves the ID, grants and location. Update paths in subsequent SQL, for example `'@SYS.OLD_REPORTS/avg.csv'`.

## ALTER STAGE · FILE / DIRECTORY {#file-actions}

{{< sql_syntax name="stage-file" >}}

{{< sql_syntax name="stage-directory" >}}

```text
ALTER STAGE [owner.]name COPY FILE source TO target;
ALTER STAGE [owner.]name RENAME FILE source TO target;
ALTER STAGE [owner.]name DROP FILE [IF EXISTS] path;
ALTER STAGE [owner.]name ADD DIRECTORY [IF NOT EXISTS] path;
ALTER STAGE [owner.]name COPY DIRECTORY source TO target;
ALTER STAGE [owner.]name RENAME DIRECTORY source TO target;
ALTER STAGE [owner.]name DROP DIRECTORY [IF EXISTS] path [RESTRICT | CASCADE];
```

> **Deletion risk.** With `WRITE` alone, a user who knows a file path can delete it. `ROLLBACK` cannot undo file changes.

`RENAME TO` changes the registered name. `RENAME FILE` and `RENAME DIRECTORY` move actual entries. Both relative paths start at the specified stage root. Directory deletion defaults to RESTRICT.

```sql
ALTER STAGE SYS.DATA ADD DIRECTORY 'daily';
ALTER STAGE SYS.DATA COPY FILE '2026/sensor.csv' TO 'daily/input.csv';
ALTER STAGE SYS.DATA RENAME FILE 'daily/input.csv' TO 'daily/day01.csv';
```

A completed operation returns one row. Failure before changes raises a SQL error. Multi-item operations stop at the first error.

| Column | Meaning |
|---|---|
| OPERATION | Subcommand, e.g. COPY FILE |
| SOURCE / TARGET | Owner-qualified stage paths. SOURCE is NULL for ADD and TARGET is NULL for DROP. |
| STATUS | SUCCESS or [PARTIAL_SUCCESS](/dbms/stage/operations/#partial) |
| MESSAGE | Reason for a skip (SUCCESS) or partial completion details |

[File paths](/dbms/stage/file-actions/#paths) · [Directory operations](/dbms/stage/directory-actions/) · [Grants](/dbms/stage/privileges/#changes)

## DROP STAGE {#drop}

{{< sql_syntax name="drop-stage" >}}

```text
DROP STAGE [IF EXISTS] [owner.]name;
```

```sql
DROP STAGE IF EXISTS SYS.OLD_REPORTS;
```

Open cursors or dependent views prevent a rename or drop.
[Troubleshoot errors](/dbms/stage/operations/#errors)

`IF EXISTS` handles a missing name only. There is no `PURGE` option to delete files. Reusing the name
creates a new ID. Grant access again and
[prepare statements again](/dbms/stage/operations/#prepare-again).
