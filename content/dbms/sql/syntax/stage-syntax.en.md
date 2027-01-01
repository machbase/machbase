---
type: dbms
title: STAGE · Locations, permissions and files
weight: 234
toc: true
description: "Register, inspect, alter or drop a stage, list files and manage read and write privileges."
nextstep: sql/syntax/read-syntax
---

{{< dbms_since "v9.0.0" >}} Standard Edition

[Create](#create) · [List](#directory-select) · [Modify files](#file-actions) · [Drop](#drop) · [Legacy syntax](/dbms/reference/support-scope-constraints/compatibility-version/#stage-global)

## Names and paths {#notation}

| Scope | Command | File path |
|---|---|---|
| USER | `ALTER STAGE @~` | `'@~/a.csv'` |
| Internal | `CREATE STAGE REPORTS` | `'@REPORTS/a.csv'` |
| External | `DESC STAGE SYS.PLC_DATA` | `'@SYS.PLC_DATA/a.csv'` |

Names are unique per owner across the instance. Omitting the owner means your own stage. Use unquoted letters, digits, `_` and `$` with a nonnumeric first character. File paths are case sensitive.

Finish transactions before administrative DDL. It can implicitly commit or fail with active savepoints. File operations do not commit the current transaction.

## CREATE STAGE {#create}

{{< sql_syntax name="create-stage" >}}

```text
CREATE STAGE [IF NOT EXISTS] name [READ ONLY | READ WRITE];
CREATE STAGE [IF NOT EXISTS] [owner.]name LOCATION 'root'
    [PROFILE 'server-profile'] [READ ONLY | READ WRITE] [COMMENT 'text'];
```

```sql
CREATE STAGE REPORTS;
CREATE STAGE IF NOT EXISTS PLC_DATA LOCATION '/data/factory/plc'
    READ ONLY COMMENT 'PLC input';
```

### Default mode {#default-mode}

- Without LOCATION, users can create their own Internal stages. The default is READ WRITE. The owner or SYS can change the mode.
- LOCATION creates an External stage. Only SYS can create it or change its mode. It defaults to READ ONLY and is owned by SYS if no owner is specified.
- IF NOT EXISTS preserves a matching definition and grants. A different type under the same name fails. READ ONLY blocks writes even for the owner and SYS.

### Option order and length limits {#stage-limits}

Put `LOCATION` first, `PROFILE` before the access mode and `COMMENT` last. Each option can appear
only once. Limits are in bytes, so multibyte characters reduce the number of characters you can use.

| Item | Maximum bytes |
|---|---:|
| `LOCATION` | 4,096 |
| `PROFILE` | 100 |
| `COMMENT` | 1,024 |

The server file system and storage provider can impose additional path limits.
[S3 profile example](/dbms/stage/storage/#s3)

## SHOW STAGES {#show}

{{< sql_syntax name="show-stages" >}}

SHOW and DESC return USER, INTERNAL or EXTERNAL in `STAGE_TYPE`. Managed paths are hidden.

```sql
SHOW STAGES;
```

Returns `OWNER_NAME`, `NAME`, `PROVIDER`, `ACCESS_MODE`, `CAN_READ`, `CAN_WRITE`, `COMMENT` and `STAGE_TYPE`. For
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
DESC STAGE { [owner.]name | @~ };
```

```sql
DESC STAGE @~;
DESC STAGE SYS.PLC_DATA;
```

Adds `STAGE_ID`, `LOCATION`, `PROFILE`, `CREATED_TIME` and `MODIFIED_TIME` to the SHOW columns.
Omitting the owner only looks up stages owned by the current user.

SYS sees `/data/factory/plc` under `LOCATION`. A grantee such as ANALYST can have a NULL location and
still read when `CAN_READ=1`. A `CAN_WRITE` value of 1 indicates database permission. Check storage
access and whether the destination already exists too.

<a id="list"></a>
<a id="list-options"></a>
<a id="list-examples"></a>
<a id="list-columns"></a>
<a id="list-access"></a>
<a id="list-errors"></a>
<a id="list-plc"></a>
<a id="rail-list-stage"></a>

## Query a listing with SELECT and DESC {#directory-select}

```sql
SELECT RELATIVE_PATH, ENTRY_TYPE, SIZE_BYTES, LAST_MODIFIED, VERSION
FROM '@~/' ORDER BY RELATIVE_PATH;
```

The default is one level. ENTRY_TYPE is FILE or DIRECTORY. Missing metadata is NULL. Without LIMIT all matches are returned. Narrow the folder first on large stores. [Filter and page](/dbms/stage/listing/#next-page)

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

- `SET READ ONLY` retains WRITE grants. When writes resume, only users who still have write access can create files. PUT and GET recheck privileges during transfer. Revocation or switching to READ ONLY can interrupt a transfer. PUT checks again before publishing.
- `RENAME TO` preserves the ID, grants and location. Update paths in subsequent SQL, for example `'@SYS.OLD_REPORTS/avg.csv'`.

## ALTER STAGE · FILE / DIRECTORY {#file-actions}

All seven file operations accept `@~` instead of `[owner.]name`. For example, `ALTER STAGE @~ ADD DIRECTORY 'work';` creates a private folder.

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
DROP STAGE [IF EXISTS] [owner.]name [CASCADE];
```

```sql
DROP STAGE IF EXISTS SYS.OLD_REPORTS;
```

Open cursors or dependent views prevent a rename or drop.
[Troubleshoot errors](/dbms/stage/operations/#errors)

`IF EXISTS` handles a missing name only. There is no `PURGE` option to delete files. Reusing the name
creates a new ID. Grant access again and
[prepare statements again](/dbms/stage/operations/#prepare-again).

- **Internal** · Plain DROP requires an empty stage. `CASCADE` **deletes files and directories**.
- **External** · Removes the registration and grants. Files remain and CASCADE is rejected.
- **USER** · You cannot drop personal storage.
