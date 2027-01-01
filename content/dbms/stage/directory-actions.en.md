---
type: dbms
title: "Create, copy, move and delete directories"
weight: 70
toc: true
description: "Copy empty folders and compare RESTRICT with CASCADE."
nextstep: stage/backup
---

{{< dbms_since "v9.0.0" >}} Standard Edition

Use B from the [backup exercise](/dbms/stage/backup/#prepare). Start with no `trial`, `trial-copy` or `review` in DATA or LAB_BACKUP. Check each statement and stop on failure.

## Create one level at a time {#add}

```sql
ALTER STAGE SYS.DATA ADD DIRECTORY 'trial';
ALTER STAGE SYS.DATA ADD DIRECTORY IF NOT EXISTS 'trial/empty';
ALTER STAGE SYS.DATA COPY FILE '2026/sensor.csv' TO 'trial/sensor.csv';
```

Repeat the second statement to keep the existing directory and see the reason in `MESSAGE`. A file at that path causes an error.

Repeating the second statement returns the following result. Check `MESSAGE` to see whether a successful operation changed anything.

| OPERATION | TARGET | STATUS | MESSAGE |
|---|---|---|---|
| ADD DIRECTORY | `@SYS.DATA/trial/empty` | SUCCESS | Directory already exists |

## Copy and move a tree {#tree}

```sql
ALTER STAGE SYS.DATA COPY DIRECTORY 'trial' TO 'trial-copy';
ALTER STAGE SYS.DATA RENAME DIRECTORY 'trial-copy' TO '@SYS.LAB_BACKUP/review';
SELECT RELATIVE_PATH, ENTRY_TYPE FROM '@SYS.LAB_BACKUP/review/' ORDER BY RELATIVE_PATH;
```

| RELATIVE_PATH | ENTRY_TYPE |
|---|---|
| review/empty/ | DIRECTORY |
| review/sensor.csv | FILE |

The copy includes empty folders. Specify a new directory name. Merging, copying or moving into a descendant and aliases of the same physical location are rejected.

## Compare empty-directory and recursive deletion {#drop}

> **Deletion risk.** With `WRITE` alone, a user who knows a file path can delete it. `ROLLBACK` cannot undo file changes.

`DROP DIRECTORY 'trial'` defaults to `RESTRICT` and fails while entries remain. Empty the directory first.

```sql
ALTER STAGE SYS.DATA DROP DIRECTORY 'trial/empty';
ALTER STAGE SYS.DATA DROP FILE 'trial/sensor.csv';
ALTER STAGE SYS.DATA DROP DIRECTORY IF EXISTS 'trial' RESTRICT;
```

**CASCADE** deletes nested files. Close readers and confirm that only this exercise’s entries appear below. Deletion does not follow links.

```sql
SELECT * FROM READ('@SYS.LAB_BACKUP/review/', 'stage.recursive=true');
```

```sql
ALTER STAGE SYS.LAB_BACKUP DROP DIRECTORY 'review' CASCADE;
```

[Storage limits](/dbms/stage/storage/#changes) · [Partial completion](/dbms/stage/operations/#partial)

## Copy a personal folder to a shared stage {#personal-tree}

Optional for USER1 before [cleaning up the Internal exercise](/dbms/stage/internal/#cleanup). Verify that archive contains only the test CSV and snapshot does not exist. Anyone with READ on REPORTS can read the entire copy.

```sql
ALTER STAGE @~ COPY DIRECTORY 'archive' TO '@REPORTS/snapshot';
SELECT RELATIVE_PATH FROM '@REPORTS/snapshot/' ORDER BY RELATIVE_PATH;
```

Verify that `snapshot/part-01.csv` is the copy you made. Remove just that copy and the empty folder.

```sql
ALTER STAGE REPORTS DROP FILE 'snapshot/part-01.csv';
ALTER STAGE REPORTS DROP DIRECTORY 'snapshot' RESTRICT;
```

## PUT · GET {#transfer}

[PUT](/dbms/stage/transfer/) does not create parents. Run `ALTER STAGE @~ ADD DIRECTORY IF NOT EXISTS 'inbox';` first. Create local folders for GET in advance. S3 uses key prefixes.
