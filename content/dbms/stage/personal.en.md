---
type: dbms
title: "Personal space · USER STAGE"
weight: 3
toc: true
description: "Move a file in @~ and see what persists across databases."
nextstep: stage/internal
---

{{< dbms_since "v9.0.0" >}} Standard Edition

[Transfer local files with PUT and GET](/dbms/stage/transfer/) · [Upload CSV and download Parquet](/dbms/cookbook/stage-transfer/)

Move the file from [the first exercise](/dbms/stage/first/) as the same user. Write `@~` as the object and quote the paths.

[11-archive.sql](/assets/dbms/stage/11-archive.sql)

```sql
ALTER STAGE @~ ADD DIRECTORY 'archive';
ALTER STAGE @~ RENAME FILE 'part-01.csv' TO 'archive/part-01.csv';

SELECT RELATIVE_PATH, SIZE_BYTES FROM '@~/archive/' ORDER BY RELATIVE_PATH;
```

| RELATIVE_PATH | SIZE_BYTES |
|---|---:|
| archive/part-01.csv | 8 |

The returned path starts at the root. Append it once to `@~/` to open the file.

```sql
SELECT ID FROM READ('@~/archive/part-01.csv', 'header=true');
```

## Switching accounts and databases {#scope}

- An account has one personal space per instance. Storage is created on first use. Switch to another accessible database with `USE` and the same query still returns 42.
- For USER2, `@~` opens USER2’s own space. Even SYS cannot share a personal space. Copy selected files to an [Internal stage](/dbms/stage/internal/).
- Manage files and folders inside the space. You cannot create, drop, rename, grant access to or change the mode of the space itself, or reference it in a persistent view.
