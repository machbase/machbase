---
type: dbms
title: "Copy, move and delete files"
weight: 60
toc: true
description: "Copy bytes, change paths and remove one verified file."
nextstep: stage/directory-actions
---

{{< dbms_since "v9.0.0" >}} Standard Edition

`file://` refers to the **client** in [machsql PUT and GET](/dbms/reference/command-line-tools/machsql/#transfer-paths) and to the **server** in [ALTER STAGE … COPY FILE](/dbms/stage/file-actions/#paths).

Keep the incoming CSV intact and work on a copy. Use B after [step 3 of the backup exercise](/dbms/stage/backup/#prepare). Only the copy changes below.

## 1. Make a copy {#copy}

```sql
ALTER STAGE SYS.DATA COPY FILE '2026/sensor.csv' TO '2026/check.csv';
SELECT RELATIVE_PATH, SIZE_BYTES FROM '@SYS.DATA/2026/' ORDER BY RELATIVE_PATH;
```

Both files have the same size. Changing the extension preserves the bytes, compression and encoding. Use [DFE](/dbms/files/export/conversion/) to convert formats.

## 2. Rename in place, then move to the root {#rename}

```sql
ALTER STAGE SYS.DATA RENAME FILE '2026/check.csv' TO '2026/review.csv';
ALTER STAGE SYS.DATA RENAME FILE '2026/review.csv' TO 'review.csv';
SELECT RELATIVE_PATH FROM '@SYS.DATA/' WHERE ENTRY_TYPE = 'FILE';
```

```text
@SYS.DATA/
  2026/check.csv  →  2026/review.csv  →  review.csv
  2026/sensor.csv
```

**Both paths start at the root of SYS.DATA.** To move to another stage, include its owner and the final file name in the destination.

```sql
ALTER STAGE SYS.DATA RENAME FILE 'review.csv' TO '@SYS.LAB_BACKUP/review.csv';
SELECT RELATIVE_PATH FROM '@SYS.LAB_BACKUP/' WHERE RELATIVE_PATH = 'review.csv';
```

## 3. Delete only the copy {#drop}

> **Deletion risk.** With `WRITE` alone, a user who knows a file path can delete it. `ROLLBACK` cannot undo file changes.

Proceed only if every step succeeded and you verified this is the file you moved. `IF EXISTS` ignores a missing file. Permission and wrong-type errors still apply.

```sql
ALTER STAGE SYS.LAB_BACKUP DROP FILE IF EXISTS 'review.csv';
```

## Choose paths {#paths}

| SQL | Source | Target |
|---|---|---|
| COPY FILE / RENAME FILE | `'2026/a.csv'` | `'b.csv'`, `'@SYS.LAB_BACKUP/b.csv'` |
| COPY FILE | `'file:///data/lab/import/part-01.csv'` | `'2026/a.csv'` |
| COPY FILE | `'2026/a.csv'` | `'file:///data/lab/export/a.csv'` |

In this SQL statement, `file://` resolves on the database server. Encode spaces as `%20` in a URI. A direct URI is allowed on only one side of COPY FILE. Register remote locations as stages.

Local and NAS targets need an existing parent. Existing targets, empty paths, roots, escapes, wildcards and paths to the same physical file are rejected.

[Required grants](/dbms/stage/privileges/#changes) · [Partial success](/dbms/stage/operations/#partial)

## Paths across stages {#qualified}

Both sides may specify a stage. In the [Internal exercise](/dbms/stage/internal/), `ALTER STAGE REPORTS COPY FILE '@~/archive/part-01.csv' TO 'part-01.csv';` copies from personal storage to REPORTS. Relative paths on both sides start at REPORTS. Prefix a literal leading @ with ./ as in `./@name/file.csv`.
