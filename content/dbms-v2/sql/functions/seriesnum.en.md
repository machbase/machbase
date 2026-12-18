---
type: dbms-v2
title: SERIESNUM
weight: 299
toc: true
hiddenNav: true
funcgroup: Ranking and series
description: Identify consecutive runs of rows that satisfy a SERIES BY condition.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

Check that `V2F_SECTIONS` does not exist in the empty practice database, then run the statements in order.

```sql
CREATE LOG TABLE V2F_SECTIONS (id INTEGER, v INTEGER);
INSERT INTO V2F_SECTIONS VALUES(1,0);
INSERT INTO V2F_SECTIONS VALUES(2,1);
INSERT INTO V2F_SECTIONS VALUES(3,1);
INSERT INTO V2F_SECTIONS VALUES(4,0);
SELECT SERIESNUM(), id, v FROM V2F_SECTIONS ORDER BY id SERIES BY v > 0;
```

IDs 2 and 3 satisfy the condition and are consecutive, so both receive series number 1.

When you finish, drop only the table you created for the exercise.

```sql
DROP TABLE V2F_SECTIONS;
```

## Syntax and usage {#reference}

{{< v2-cut >}}

Returns the number of the contiguous `SERIES BY` interval containing each row. Rows in the same interval share a number, regardless of their position within it. The return type is BIGINT. Without `SERIES BY`, the result is always 1.

```sql
SERIESNUM()
```

```sql
Mach> CREATE LOG TABLE V2F_INTERVAL_LOG (C1 INTEGER, C2 INTEGER);
Created successfully.

Mach> INSERT INTO V2F_INTERVAL_LOG VALUES (0, 1);
1 row(s) inserted.

Mach> INSERT INTO V2F_INTERVAL_LOG VALUES (1, 2);
1 row(s) inserted.

Mach> INSERT INTO V2F_INTERVAL_LOG VALUES (2, 3);
1 row(s) inserted.

Mach> INSERT INTO V2F_INTERVAL_LOG VALUES (3, 2);
1 row(s) inserted.

Mach> INSERT INTO V2F_INTERVAL_LOG VALUES (4, 1);
1 row(s) inserted.

Mach> INSERT INTO V2F_INTERVAL_LOG VALUES (5, 2);
1 row(s) inserted.

Mach> INSERT INTO V2F_INTERVAL_LOG VALUES (6, 3);
1 row(s) inserted.

Mach> INSERT INTO V2F_INTERVAL_LOG VALUES (7, 1);
1 row(s) inserted.


Mach> SELECT SERIESNUM(), C1, C2 FROM V2F_INTERVAL_LOG ORDER BY C1 SERIES BY C2 > 1;
SERIESNUM() C1 C2
-------------------------------------------------
1 1 2
1 2 3
1 3 2
2 5 2
2 6 3
[5] row(s) selected.
```

When finished, drop the table from the eight-row example only if you created it.

```sql
DROP TABLE V2F_INTERVAL_LOG;
```
